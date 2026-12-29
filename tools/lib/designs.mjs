// Design files of boards: parts/designs.json, an index of the files repository (printermuseum/boards), and electronics/designs.json,
// the same for hobby electronics.
// Paths in it are relative to its `base`. The file may be missing: then no part has designs.
// A design may list the `versions` it was sold in: {id, name, about, picture?}. The first one is shown at first, and each
// `id` is the name of a material variant (KHR_materials_variants) in the 3D model. `version_sources` says who says so.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './data.mjs';

export const DESIGNS_FILE = path.join(ROOT, 'parts', 'designs.json');
export const ELECTRONICS_DESIGNS_FILE = path.join(ROOT, 'electronics', 'designs.json');
export const loadDesigns = (file = DESIGNS_FILE) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);

const REQUIRED = ['id', 'parts', 'title', 'licence', 'credit', 'source_url', 'format', 'route', 'files'];
const https = (u) => typeof u === 'string' && /^https:\/\/[^\s"<>]+$/.test(u);
const relative = (p) => typeof p === 'string' && p !== '' && !/^\/|^[a-z][a-z0-9+.-]*:|(^|\/)\.\.(\/|$)|[\\?#"<>]/i.test(p);

/** What is wrong with a designs document, as plain messages. partKeys holds "kind/maker/id". */
export function designProblems(doc, partKeys) {
  if (!doc) return [];
  const out = [];
  if (!https(doc.base) || !doc.base.endsWith('/')) out.push('base must be an https address ending in /');
  if (!https(doc.repo)) out.push('repo must be an https address');
  if (!Array.isArray(doc.designs)) return [...out, 'designs must be a list'];
  const seen = new Set();
  for (const d of doc.designs) {
    const say = (m) => out.push(`${d.id || '(no id)'}: ${m}`);
    const key = `${d.id} ${d.rev || ''}`;
    if (seen.has(key)) say('listed twice with the same rev');
    seen.add(key);
    for (const k of REQUIRED) if (!d[k] || (Array.isArray(d[k]) && !d[k].length)) say(`${k} is missing`);
    if (d.licence && /^(none|not stated|unknown)$/i.test(d.licence)) say('licence is not set: without one the archive keeps no copy');
    for (const p of Array.isArray(d.parts) ? d.parts : []) if (!partKeys.has(p)) say(`part "${p}" has no entry`);
    if (d.source_url && !https(d.source_url)) say('source_url must be an https address');
    if (typeof d.native !== 'boolean') say('native must be true or false');
    if (d.placeholders !== null && (!Number.isInteger(d.placeholders) || d.placeholders < 0)) say('placeholders must be a whole number, or null when they were not counted');
    else if (d.placeholders !== 0) for (const k of ['model', 'picture']) if (d[k]) say(`${k} must be null while ${d.placeholders ?? 'uncounted'} placeholders are left`);
    for (const k of ['picture', 'model', 'board']) if (d[k] && !relative(d[k])) say(`${k} must be a path below base`);
    for (const s of d.schematics || []) if (!relative(s)) say(`schematic "${s}" must be a path below base`);
    if (d.versions !== undefined || d.version_sources !== undefined) versionProblems(d, say);
    for (const f of d.files || []) {
      if (!relative(f.path)) say(`file path "${f.path}" must be a path below base`);
      if (!['original', 'converted', 'view'].includes(f.kind)) say(`file "${f.path}": kind must be original, converted or view`);
      if (!f.label) say(`file "${f.path}" has no label`);
    }
  }
  return out;
}

function versionProblems(d, say) {
  if (!Array.isArray(d.versions) || !d.versions.length) return say('versions must be a list with at least one version');
  const ids = new Set();
  for (const v of d.versions) {
    const id = v?.id;
    if (typeof id !== 'string' || !/^[A-Za-z0-9-]+$/.test(id)) say(`version id "${id}" must be letters, digits or -`);
    if (ids.has(id)) say(`version "${id}" is listed twice`);
    ids.add(id);
    if (!v?.name) say(`version "${id}" has no name`);
    if (!v?.about || v.about.length > 80) say(`version "${id}": about must be one sentence of at most 80 characters`);
    for (const k of Object.keys(v || {})) if (!['id', 'name', 'about', 'picture'].includes(k)) say(`version "${id}": unknown field ${k}`);
    if (v?.picture && !relative(v.picture)) say(`version "${id}": picture must be a path below base`);
    if (v?.picture && d.placeholders !== 0) say(`version "${id}": picture must be null while ${d.placeholders ?? 'uncounted'} placeholders are left`);
  }
  if (!Array.isArray(d.version_sources) || !d.version_sources.length) return say('versions need version_sources');
  for (const s of d.version_sources) if (!s?.title || !https(s.url)) say('each of version_sources needs a title and an https url');
}
