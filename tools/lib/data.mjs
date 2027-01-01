// Loads every brand, machine, file list, mod and photo list under brands/.
// Shared by the validator (tools/validate.mjs) and the site build (site/src/lib/data.ts).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const BRANDS_DIR = path.join(ROOT, 'brands');

const isDir = (p) => fs.existsSync(p) && fs.statSync(p).isDirectory();
const listDirs = (p) => (isDir(p) ? fs.readdirSync(p).filter((n) => !n.startsWith('.') && isDir(path.join(p, n))).sort() : []);

export function readYaml(file) {
  const text = fs.readFileSync(file, 'utf8');
  const doc = YAML.parseDocument(text, { prettyErrors: true });
  if (doc.errors.length) {
    const e = new Error(doc.errors.map((x) => x.message).join('\n'));
    e.file = file;
    throw e;
  }
  return doc.toJS();
}

function readYamlDir(dir) {
  if (!isDir(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((n) => /\.ya?ml$/.test(n))
    .sort()
    .map((n) => ({ file: path.join(dir, n), data: readYaml(path.join(dir, n)) }));
}

/** The addresses of the sites with moving models: models/sites.yaml. */
export const SITES_FILE = path.join(ROOT, 'models', 'sites.yaml');
let sites;
export const loadSites = () => (sites ??= readYaml(SITES_FILE));
/** A machine's viewers and build guide name a site and a model. This adds the address. An unknown site is left without one, and the schema check then names it. */
export function addAddresses(machine, list = loadSites()) {
  for (const v of machine?.model?.viewers || []) {
    const kind = v.sim ? 'sim' : 'model';
    if (!v.url && list[v.site] && v[kind]) v.url = `${list[v.site]}view/?${kind}=${v[kind]}&embed=1`;
  }
  for (const g of machine?.model?.guides || []) if (list[g.site] && g.name) g.url = `${list[g.site]}guides/${g.name}/`;
  return machine;
}

const rel = (p) => path.relative(ROOT, p);

/** Every data file with its parsed content and the schema it must match. */
export function loadAll() {
  const brands = [];
  for (const brandId of listDirs(BRANDS_DIR)) {
    const dir = path.join(BRANDS_DIR, brandId);
    const brandFile = path.join(dir, 'brand.yaml');
    const brand = {
      id: brandId,
      dir,
      file: brandFile,
      data: fs.existsSync(brandFile) ? readYaml(brandFile) : null,
      photos: fs.existsSync(path.join(dir, 'photos', 'photos.yaml')) ? { file: path.join(dir, 'photos', 'photos.yaml'), data: readYaml(path.join(dir, 'photos', 'photos.yaml')) } : null,
      machines: [],
    };
    for (const machineId of listDirs(dir)) {
      const mdir = path.join(dir, machineId);
      const mfile = path.join(mdir, 'machine.yaml');
      if (!fs.existsSync(mfile)) continue;
      const filesFile = path.join(mdir, 'files.yaml');
      const photosFile = path.join(mdir, 'photos', 'photos.yaml');
      const modLinksFile = path.join(mdir, 'mod-links.yaml');
      brand.machines.push({
        id: machineId,
        brand: brandId,
        dir: mdir,
        file: mfile,
        data: addAddresses(readYaml(mfile)),
        files: fs.existsSync(filesFile) ? { file: filesFile, data: readYaml(filesFile) } : null,
        photos: fs.existsSync(photosFile) ? { file: photosFile, data: readYaml(photosFile) } : null,
        mods: readYamlDir(path.join(mdir, 'mods')),
        modLinks: fs.existsSync(modLinksFile) ? { file: modLinksFile, data: readYaml(modLinksFile) || [] } : null,
      });
    }
    brands.push(brand);
  }
  return brands;
}

/** Community builds: community/<id>.yaml, with what it stores in community/<id>/ (files/, photos/, thumbs/). */
export const COMMUNITY_DIR = path.join(ROOT, 'community');
export function loadCommunity() {
  return readYamlDir(COMMUNITY_DIR).map((x) => ({ ...x, id: path.basename(x.file).replace(/\.ya?ml$/, ''), dir: COMMUNITY_DIR }));
}

/** Mods that fit many printers, links only. */
export const GENERAL_MODS_FILE = path.join(ROOT, 'mods', 'general.yaml');
export const loadGeneralMods = () => (fs.existsSync(GENERAL_MODS_FILE) ? readYaml(GENERAL_MODS_FILE) || [] : []);

/** The how-to guides in guides/: facts at the top between --- lines, the text in Markdown under them. */
export function loadGuides() {
  const dir = path.join(ROOT, 'guides');
  if (!isDir(dir)) return [];
  return fs.readdirSync(dir).filter((n) => n.endsWith('.md')).sort().map((n) => {
    const [, head, text] = fs.readFileSync(path.join(dir, n), 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) || [];
    if (!head) throw new Error(`guides/${n}: starts with a --- block holding title and summary`);
    const { title, summary, link, printers = [], section, pictures } = YAML.parse(head);
    return { id: n.slice(0, -3), title, summary, link: link || title, printers, section: section || 'software', pictures: !!pictures, text: text.trim() };
  });
}

/** Commits that touched a path, newest first. Empty outside a git checkout or in a shallow clone. */
export function gitHistory(p, limit = 50) {
  try {
    const out = execFileSync(
      'git',
      ['log', `-n${limit}`, '--follow', '--format=%H%x1f%an%x1f%aI%x1f%s', '--', rel(p)],
      { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    return out
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [hash, author, date, subject] = line.split('\x1f');
        return { hash, author, date, subject };
      });
  } catch {
    return [];
  }
}

/** History of a whole folder (no --follow, which takes one file). */
export function gitFolderHistory(dir, limit = 50) {
  try {
    const out = execFileSync('git', ['log', `-n${limit}`, '--format=%H%x1f%an%x1f%aI%x1f%s', '--', rel(dir)], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [hash, author, date, subject] = line.split('\x1f');
        return { hash, author, date, subject };
      });
  } catch {
    return [];
  }
}

export { rel };

// Boards, stepper drivers, hotends, extruders and accessories: parts/{kind}/{maker}.yaml, each part keyed maker/id within its kind.
// A part's picture, if there is one, is parts/{kind}/photos/{maker}-{id}.(jpg|png|webp).
export const PART_KINDS = ['boards', 'drivers', 'hotends', 'extruders', 'accessories'];
// `based_on.part` is maker/id in the same kind, or kind/maker/id in another one.
export const partRef = (kind, ref) => (ref.split('/').length === 3 ? ref : `${kind}/${ref}`);
export function partPhoto(kind, maker, id) {
  return ['jpg', 'png', 'webp'].map((e) => path.join(ROOT, 'parts', kind, 'photos', `${maker}-${id}.${e}`)).find((p) => fs.existsSync(p)) || null;
}
export function loadParts() {
  return PART_KINDS.flatMap((kind) => {
    const dir = path.join(ROOT, 'parts', kind);
    return (fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n)).sort() : []).map((n) => ({ kind, maker: n.replace(/\.ya?ml$/, ''), file: path.join(dir, n), data: readYaml(path.join(dir, n)) || {} }));
  });
}
