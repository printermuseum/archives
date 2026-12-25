// Design files of boards: parts/designs.json, an index of the files repository (printermuseum/boards).
// Paths in it are relative to its `base`. The file may be missing: then no part has designs.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './data.mjs';

export const DESIGNS_FILE = path.join(ROOT, 'parts', 'designs.json');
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
    for (const p of Array.isArray(d.parts) ? d.parts : []) if (!partKeys.has(p)) say(`part "${p}" has no entry in parts/`);
    if (d.source_url && !https(d.source_url)) say('source_url must be an https address');
    if (typeof d.native !== 'boolean') say('native must be true or false');
    if (d.placeholders !== null && (!Number.isInteger(d.placeholders) || d.placeholders < 0)) say('placeholders must be a whole number, or null when they were not counted');
    else if (d.placeholders !== 0) for (const k of ['model', 'picture']) if (d[k]) say(`${k} must be null while ${d.placeholders ?? 'uncounted'} placeholders are left`);
    for (const k of ['picture', 'model', 'board']) if (d[k] && !relative(d[k])) say(`${k} must be a path below base`);
    for (const s of d.schematics || []) if (!relative(s)) say(`schematic "${s}" must be a path below base`);
    for (const f of d.files || []) {
      if (!relative(f.path)) say(`file path "${f.path}" must be a path below base`);
      if (!['original', 'converted', 'view'].includes(f.kind)) say(`file "${f.path}": kind must be original, converted or view`);
      if (!f.label) say(`file "${f.path}" has no label`);
    }
  }
  return out;
}
