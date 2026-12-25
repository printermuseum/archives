// Who made a file: the maker, us, or somebody else. The same words go on the site, into Markdown and into the API.
export const OFFICIAL = { kind: 'official', label: 'Official source' };
export const COMMUNITY = { kind: 'community', label: 'Community' };
export const ours = (from) => ({ kind: 'ours', label: from === 'official' ? 'Built by us from the official CAD' : from === 'measured' ? 'Built by us from measurements' : 'Built by us' });

export const versionBadge = (v) => ours(v.official ? 'official' : v.kind === 'modelled' ? 'measured' : null);

// A Wayback address stands for the page it saved.
const unwrap = (u) => String(u || '').replace(/^https?:\/\/web\.archive\.org\/web\/\d+[a-z_]*\//, '');
const parse = (u) => {
  try {
    const x = new URL(/^https?:/.test(u) ? u : `http://${u}`);
    return { host: x.hostname.replace(/^www\./, ''), org: x.pathname.split('/')[1]?.toLowerCase() || '' };
  } catch { return null; }
};
const FORGES = /^(github\.com|raw\.githubusercontent\.com|codeload\.github\.com|gitlab\.com)$/;
const forge = (h) => (FORGES.test(h) ? (h === 'gitlab.com' ? h : 'github.com') : h);

/** True when an address is on the maker's own site or in the maker's own GitHub organisation (brand links official or repo). */
export function fromMaker(url, brand) {
  const u = url && parse(unwrap(url));
  if (!u) return false;
  return (brand?.links || []).filter((l) => l.kind === 'official' || l.kind === 'repo').some((l) => {
    const b = parse(unwrap(l.url));
    if (!b) return false;
    if (FORGES.test(b.host)) return Boolean(b.org) && forge(u.host) === forge(b.host) && u.org === b.org;
    return l.kind === 'official' && (u.host === b.host || u.host.endsWith(`.${b.host}`));
  });
}

/** A file of a machine: CAD goes by cad_origin, everything else by where it came from. Null: no badge. */
export function fileBadge(f, brand) {
  if (f.kind === 'cad' && f.cad_origin) return f.cad_origin === 'official' ? OFFICIAL : COMMUNITY;
  return fromMaker(f.origin_url, brand) ? OFFICIAL : null;
}

/** A file of a design (parts/designs.json). `official: false` marks a board somebody other than the maker changed. */
export function designBadge(f, design) {
  const changed = design.official === false || f.official === false || /\bchanged by\b/i.test(design.rev || '');
  if (f.kind === 'original') return changed ? COMMUNITY : OFFICIAL;
  return f.kind === 'converted' || f.kind === 'view' ? ours() : null;
}
