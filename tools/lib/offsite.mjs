// The Pages site has a size limit. Two ways to stay under it, and the rule for both is here and nowhere else:
// big downloads and SolidCraft models are not copied, GitHub serves them from the repository (offsite); big STEP
// files, which CI makes and the repository does not hold, are stored compressed and unpacked on download (packed).
export const OFFSITE = {
  minBytes: 500_000,
  kinds: ['zip', 'stp', 'dxf', 'stl'], // not pdf: the site shows those in the browser, GitHub would download them
  models: true, // SolidCraft models (.sc): downloads, "Open in SolidCraft" and the viewer read them from there
  packed: ['step'],
  keep: ['brands/printrbot/play/model/'], // outside links point at these: they stay on the site, as they are
};

const kindOf = (file) => file.slice(file.lastIndexOf('.') + 1).toLowerCase();
const big = (file, size, rule) => size >= rule.minBytes && !rule.keep.some((k) => file.startsWith(k));

/** Whether a repo file is served from the repository. `file` is its path from the repo root, with forward slashes. */
export function offsite(file, size, rule = OFFSITE) {
  return big(file, size, rule) && (kindOf(file) === 'sc' ? rule.models : rule.kinds.includes(kindOf(file)));
}

/** Whether the site stores a file as `<name>.gz`. */
export const packed = (file, size, rule = OFFSITE) => big(file, size, rule) && rule.packed.includes(kindOf(file));

/** Where GitHub serves the repository's files, ending in "/", or null (no repo address: everything is copied). */
export function rawBase(repoUrl, branch) {
  const repo = /^https:\/\/github\.com\/([^/]+\/[^/]+?)(\.git)?\/?$/.exec(repoUrl || '')?.[1];
  return repo ? `https://raw.githubusercontent.com/${repo}/${branch}/` : null;
}

export const rawUrl = (base, file) => base + file.split('/').map(encodeURIComponent).join('/');

// GitHub sends these as plain text, which a browser shows instead of saving, so the site's own script saves them
// (site.js, data-save).
export const TEXT_KINDS = ['stp', 'step', 'dxf', 'stl', 'hex'];
export const needsSave = (url) => TEXT_KINDS.includes(kindOf(url));
