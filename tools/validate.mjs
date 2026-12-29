#!/usr/bin/env node
// Archive data validation: schemas, cross-references, checksums, licences, image sizes, personal data.
// Usage: node tools/validate.mjs        (exits 1 on any error; prints GitHub annotations under Actions)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { gunzipSync } from 'node:zlib';
import { ROOT, BRANDS_DIR, COMMUNITY_DIR, GENERAL_MODS_FILE, loadAll, loadCommunity, loadGeneralMods, loadGuides, loadParts, loadElectronics, kindDir, readYaml, rel, PART_KINDS, ELECTRONICS, partRef, partPhoto } from './lib/data.mjs';
import { loadDesigns, designProblems, DESIGNS_FILE, ELECTRONICS_DESIGNS_FILE } from './lib/designs.mjs';

export const LIMITS = {
  modelBytes: 50 * 1024 * 1024, // .sc models: GitHub warns above 50 MB
  repoFileBytes: 20 * 1024 * 1024, // bigger files go to release assets
  imageBytes: 1.5 * 1024 * 1024,
};
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
// Private infrastructure that must never be published: tailnet hosts and local home paths (not a /home/ inside a web address).
const PRIVATE = /\b[\w-]+\.ts\.net\b|(?<!https?:\/\/[^\s\"']*)\/(?:var\/)?home\/[\w.-]+|(?<!\d\.)\b(?:127|10|192\.168|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))(?:\.\d{1,3}){2,3}\b(?!\.\d)/; // private ranges only: firmware versions look like 1.0.2.22 or 01.10.00.00
const TEXT_EXT = /\.(ya?ml|json|txt|cfg|md|csv|tsv|gcode|ini|h)$/i;

const UNPACKED = 256 * 1024 * 1024; // the most a packed simulation file may hold; also stops a zip bomb
const glbHeader = (b) => (b.subarray(0, 4).toString() === 'glTF' ? b.subarray(20, 20 + b.readUInt32LE(12)) : null);

/** A printer's simulation/ folder: the needed files are there, readable, and hold no paths, addresses or emails, also inside .gz. */
export function simulationProblems(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const bad = (file, msg) => out.push({ file, msg });
  const need = (d, names) => names.forEach((n) => fs.existsSync(path.join(d, n)) || bad(d, `${n} is missing (CONTRIBUTING.md, Simulations)`));
  need(dir, ['model.glb.gz', 'motion.json', 'machine.json']);
  const prints = path.join(dir, 'prints');
  if (fs.existsSync(prints)) for (const n of fs.readdirSync(prints)) need(path.join(prints, n), ['sim.json', 'run.json.gz', 'print.gcode.gz']);
  for (const e of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) { if (!e.isDirectory()) bad(path.join(e.parentPath, e.name), 'only plain files, no links'); continue; }
    const file = path.join(e.parentPath, e.name);
    if (!/\.(json|gz)$/.test(file)) continue;
    let b = fs.readFileSync(file);
    try { if (file.endsWith('.gz')) b = gunzipSync(b, { maxOutputLength: UNPACKED }); } catch { bad(file, `cannot be unpacked, or holds more than ${UNPACKED / 1048576} MB`); continue; }
    if (/\.glb\.gz$/.test(file) && !(b = b.length > 20 ? glbHeader(b) : null)) { bad(file, 'is not a binary glTF model'); continue; }
    const text = b.toString('utf8');
    if (/\.json(\.gz)?$/.test(file)) try { JSON.parse(text); } catch { bad(file, 'is not valid JSON'); }
    const hit = text.match(PRIVATE) || text.match(EMAIL);
    if (hit) bad(file, `contains "${hit[0].slice(0, 80)}", which looks like a private host, local path or email address. Remove it.`);
  }
  return out;
}

const sameLink = (u) => String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '').toLowerCase();

/** mod-links.yaml against mods/: no id or link twice, and every based_on leads somewhere. */
export function modLinkProblems(m, machineKeys) {
  const out = [];
  const links = (Array.isArray(m.modLinks?.data) ? m.modLinks.data : []).filter((l) => l && typeof l === 'object');
  const ids = new Map();
  const urls = new Map();
  for (const mod of m.mods) {
    ids.set(mod.data.id, rel(mod.file));
    for (const l of mod.data.links || []) urls.set(sameLink(l.url), rel(mod.file));
  }
  for (const l of links) {
    const file = m.modLinks.file;
    if (ids.has(l.id)) out.push({ file, msg: `"${l.id}" is already in ${ids.get(l.id)}: a mod is written up or listed as a link, not both` });
    else ids.set(l.id, 'this list');
    if (!l.url) continue;
    if (urls.has(sameLink(l.url))) out.push({ file, msg: `"${l.id}": ${l.url} is already in ${urls.get(sameLink(l.url))}` });
    else urls.set(sameLink(l.url), 'this list');
  }
  const refs = [...m.mods.map((x) => [x.file, x.data]), ...links.map((l) => [m.modLinks.file, l])];
  for (const [file, x] of refs) for (const b of Array.isArray(x.based_on) ? x.based_on : []) {
    if (b.mod && (b.mod === x.id || !ids.has(b.mod))) out.push({ file, msg: `"${x.id}": based_on mod "${b.mod}" is not another mod or link of this machine` });
    if (b.machine && !machineKeys.has(b.machine)) out.push({ file, msg: `"${x.id}": based_on machine "${b.machine}" is not in the archive` });
  }
  return out;
}

/** mods/general.yaml: no id or address twice, no address that a printer already lists, and every printer exists. */
export function generalModProblems(general, brands, machineKeys) {
  const list = (Array.isArray(general) ? general : []).filter((x) => x && typeof x === 'object');
  const out = modLinkProblems({ mods: [], modLinks: { file: GENERAL_MODS_FILE, data: list } }, machineKeys);
  const at = new Map();
  for (const b of brands) for (const m of b.machines) {
    for (const x of m.mods) for (const l of x.data.links || []) at.set(sameLink(l.url), rel(x.file));
    for (const l of Array.isArray(m.modLinks?.data) ? m.modLinks.data : []) if (l?.url) at.set(sameLink(l.url), rel(m.modLinks.file));
  }
  for (const x of list) {
    if (x.url && at.has(sameLink(x.url))) out.push({ file: GENERAL_MODS_FILE, msg: `"${x.id}": ${x.url} is already in ${at.get(sameLink(x.url))}: a mod is in one printer's list or in this one, not both` });
    for (const k of Array.isArray(x.machines) ? x.machines : []) if (!machineKeys.has(k)) out.push({ file: GENERAL_MODS_FILE, msg: `"${x.id}": machine "${k}" is not in the archive` });
  }
  return out;
}

export function makeAjv() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const dir = path.join(ROOT, 'schema');
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.schema.json'))) {
    ajv.addSchema(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  }
  return ajv;
}

export function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function walk(dir, out = []) {
  for (const n of fs.readdirSync(dir)) {
    if (n.startsWith('.')) continue;
    const p = path.join(dir, n);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** Collects every source id a fact-bearing object refers to. */
function factRefs(obj, out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (Array.isArray(obj)) {
    obj.forEach((x) => factRefs(x, out));
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'sources' && Array.isArray(v) && v.every((x) => typeof x === 'string')) out.push(...v);
    else if (k !== 'sources') factRefs(v, out);
  }
  return out;
}

export function validate({ brands = loadAll(), community = loadCommunity(), generalMods = loadGeneralMods(), checkFiles = true, designs } = {}) {
  const ajv = makeAjv();
  const errors = [];
  const warnings = [];
  const err = (file, msg) => errors.push({ file: rel(file), msg });
  const warn = (file, msg) => warnings.push({ file: rel(file), msg });

  const check = (schemaId, data, file) => {
    const v = ajv.getSchema(`https://printermuseum.xyz/schema/${schemaId}.schema.json`);
    if (!v(data)) for (const e of v.errors) err(file, `${e.instancePath || '/'} ${e.message}${e.params?.additionalProperty ? `: ${e.params.additionalProperty}` : ''}`);
  };

  // Coverage lists: one file per author.
  const yamls = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n)).map((n) => path.join(dir, n)) : []);
  for (const file of yamls(path.join(ROOT, 'coverage'))) {
    const data = readYaml(file);
    check('coverage', data, file);
    const seen = new Set();
    for (const i of data.items || []) { if (seen.has(i.url)) err(file, `listed twice: ${i.url}`); seen.add(i.url); }
  }

  // Photos (machine or brand): each one exists, says where it came from, and every image in photos/ is listed.
  const checkPhotos = (ph, dir, sources) => {
    check('photos', ph.data, ph.file);
    const listed = new Set();
    for (const p of ph.data.photos || []) {
      listed.add(p.file);
      if (!fs.existsSync(path.join(dir, 'photos', p.file))) err(ph.file, `photo ${p.file} does not exist`);
      if (p.source && !sources.has(p.source)) err(ph.file, `unknown source "${p.source}"`);
      if (!p.origin_url && !p.credit) err(ph.file, `photo ${p.file} needs origin_url (where it came from) or credit (who took it)`);
    }
    for (const f of fs.readdirSync(path.join(dir, 'photos'))) if (/\.(jpe?g|png|webp|gif|avif)$/i.test(f) && !listed.has(f)) err(ph.file, `${f} is in photos/ but not in photos.yaml`);
  };

  checkFieldsDictionary(err);

  const machineIndex = new Set();
  for (const b of brands) for (const m of b.machines) machineIndex.add(`${b.id}/${m.id}`);

  if (generalMods.length) check('mods-general', generalMods, GENERAL_MODS_FILE);
  for (const x of generalModProblems(generalMods, brands, machineIndex)) err(x.file, x.msg);

  for (const b of brands) {
    if (!b.data) {
      err(path.join(b.dir, 'brand.yaml'), 'missing brand.yaml');
      continue;
    }
    check('brand', b.data, b.file);
    if (b.data.id !== b.id) err(b.file, `id "${b.data.id}" must match the folder name "${b.id}"`);
    const brandSources = new Set((b.data.sources || []).map((s) => s.id));
    dupes((b.data.sources || []).map((s) => s.id)).forEach((d) => err(b.file, `duplicate source id "${d}"`));
    for (const ref of factRefs({ ...b.data, sources: undefined })) {
      if (!brandSources.has(ref)) err(b.file, `unknown source "${ref}"`);
    }
    for (const f of b.data.family || []) {
      if (f.machine && !machineIndex.has(`${b.id}/${f.machine}`)) err(b.file, `family entry "${f.name}" names machine "${f.machine}", which has no folder`);
    }
    for (const m of b.machines) {
      if (!(b.data.family || []).some((f) => f.machine === m.id)) warn(b.file, `machine "${m.id}" is not listed in family`);
    }
    // Series: when a brand has them, every model belongs to exactly one that exists.
    const seriesIds = new Set((b.data.series || []).map((x) => x.id));
    dupes((b.data.series || []).map((x) => x.id)).forEach((d) => err(b.file, `duplicate series id "${d}"`));
    for (const f of b.data.family || []) {
      if (f.series && !seriesIds.has(f.series)) err(b.file, `family entry "${f.name}" names series "${f.series}", which is not in series`);
      if (seriesIds.size && !f.series) err(b.file, `family entry "${f.name}" has no series`);
    }
    for (const x of b.data.series || []) if (!(b.data.family || []).some((f) => f.series === x.id)) warn(b.file, `series "${x.id}" has no models`);
    if (b.data.cover && !b.machines.some((m) => m.id === b.data.cover)) err(b.file, `cover "${b.data.cover}" is not a machine of this brand`);
    if (b.photos) checkPhotos(b.photos, b.dir, new Set());
    if (!/^https:/.test(b.data.mirror?.manifest || '') && b.data.mirror && !fs.existsSync(path.join(ROOT, b.data.mirror.manifest))) err(b.file, `mirror manifest ${b.data.mirror.manifest} does not exist`);
    if (b.data.logo && !fs.existsSync(path.join(b.dir, b.data.logo))) err(b.file, `logo ${b.data.logo} does not exist`);

    for (const m of b.machines) validateMachine(b, m, { check, err, warn, checkFiles, machineIndex, checkPhotos });
  }

  for (const c of community) validateBuild(c, { check, err, checkFiles, machineIndex, checkPhotos });

  // Personal data and image sizes across the whole data tree.
  {
    for (const p of [BRANDS_DIR, COMMUNITY_DIR, path.join(ROOT, 'parts'), path.join(ROOT, ELECTRONICS)].filter((d) => fs.existsSync(d)).flatMap((d) => walk(d))) {
      if (/\.ya?ml$/.test(p)) {
        const lines = fs.readFileSync(p, 'utf8').split('\n');
        lines.forEach((line, i) => {
          const m = line.match(EMAIL);
          if (m) err(p, `line ${i + 1}: looks like an email address (${m[0]}). No personal data in the archive.`);
          const wb = line.match(/web\.archive\.org\/web\/(\d{1,13})(?:id_|im_)?\//);
          if (wb) err(p, `line ${i + 1}: Wayback timestamp ${wb[1]} is not a capture; it redirects to the nearest one, so the date can be wrong. Use the full 14-digit timestamp of the capture you read.`);
        });
      }
      if (TEXT_EXT.test(p) && fs.statSync(p).size < 5 * 1024 * 1024) {
        const m = fs.readFileSync(p, 'utf8').match(PRIVATE);
        if (m) err(p, `contains "${m[0]}", which looks like a private host, IP address or local path. Remove it before archiving.`);
      }
      if (IMAGE_EXT.test(p)) {
        const size = fs.statSync(p).size;
        if (size > LIMITS.imageBytes) err(p, `image is ${(size / 1048576).toFixed(1)} MB; the limit is ${LIMITS.imageBytes / 1048576} MB. Resize it.`);
      }
      const size = fs.statSync(p).size;
      const limit = p.endsWith('.sc') ? LIMITS.modelBytes : LIMITS.repoFileBytes;
      // Renders that tools/render-cad.mjs put next to a model are git-ignored, so the repo limit isn't theirs.
      const generated = /\/model\/[^/]+\.(step|png|glb)$/.test(p) && fs.existsSync(p.replace(/\.\w+$/, '.sc'));
      if (size > limit && !generated) err(p, `${(size / 1048576).toFixed(0)} MB is over the ${limit / 1048576} MB repo limit. Store it as a release asset.`);
    }
  }
  const parts = [...loadParts(), ...loadElectronics()];
  for (const { kind, file, data } of parts) check(kind === ELECTRONICS ? ELECTRONICS : 'parts', data, file);
  for (const kind of [...PART_KINDS, ELECTRONICS]) {
    const dir = path.join(kindDir(kind), 'photos');
    const names = new Set(parts.filter((f) => f.kind === kind).flatMap((f) => (f.data.parts || []).map((p) => `${f.maker}-${p.id}`)));
    for (const n of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => !x.startsWith('.')) : []) {
      const file = path.join(dir, n);
      if (!/\.(jpg|png|webp)$/.test(n) || !names.has(n.replace(/\.\w+$/, ''))) err(file, 'a part picture is named MAKER-ID.jpg, .png or .webp after an entry of this kind');
      if (fs.statSync(file).size > LIMITS.imageBytes) err(file, `image is over ${LIMITS.imageBytes / 1048576} MB. Resize it.`);
    }
  }
  for (const [a, b] of samePictures(path.join(kindDir(ELECTRONICS), 'photos'))) err(b, `the same picture as ${a}: a photo must show this very product`);
  for (const x of partProblems(parts, machineIndex)) (x.warn ? warn : err)(x.file, x.msg);
  try {
    const partKeys = new Set(parts.flatMap((f) => (f.data.parts || []).map((p) => `${f.kind}/${f.maker}/${p.id}`)));
    for (const msg of designProblems(designs === undefined ? loadDesigns() : designs, partKeys)) err(DESIGNS_FILE, msg);
  } catch (e) { err(DESIGNS_FILE, e.message); }
  try {
    const keys = new Set(parts.filter((f) => f.kind === ELECTRONICS).flatMap((f) => (f.data.parts || []).map((p) => `${f.kind}/${f.maker}/${p.id}`)));
    for (const msg of designProblems(loadDesigns(ELECTRONICS_DESIGNS_FILE), keys)) err(ELECTRONICS_DESIGNS_FILE, msg);
  } catch (e) { err(ELECTRONICS_DESIGNS_FILE, e.message); }
  const slicerFile = path.join(ROOT, 'software', 'slicers.yaml');
  const programs = readYaml(slicerFile).programs;
  for (const p of programs) {
    const src = new Set(p.sources.map((s) => s.id));
    if (p.based_on && !programs.some((x) => x.id === p.based_on)) err(slicerFile, `${p.id}: based_on "${p.based_on}" is not in the list`);
    for (const x of [p.first_release, p.last_release, ...(p.milestones || [])]) if (x && !src.has(x.source)) err(slicerFile, `${p.id}: no source "${x.source}"`);
    for (const b of p.used_by || []) if (!brands.some((x) => x.id === b)) err(slicerFile, `${p.id}: unknown brand "${b}"`);
  }
  if (new Set(programs.map((p) => p.id)).size !== programs.length) err(slicerFile, 'two programs have the same id');
  const keys = new Set(brands.flatMap((b) => b.machines.map((m) => `${b.id}/${m.id}`)));
  for (const g of loadGuides()) {
    const at = path.join(ROOT, 'guides', `${g.id}.md`);
    if (!g.title || !g.summary) err(at, 'a guide needs a title and a summary');
    for (const k of g.printers) if (!keys.has(k)) err(at, `unknown printer "${k}"`);
  }

  return { errors, warnings };
}

/** schema/fields.yaml must label exactly the fact fields the machine schema defines. */
// Links between parts, their sources, and the printers that used them.
export function partProblems(parts, machineIndex) {
  const out = [];
  const keys = new Set(parts.flatMap((f) => (f.data.parts || []).map((p) => `${f.kind}/${f.maker}/${p.id}`)));
  for (const f of parts) {
    const ids = new Set((f.data.sources || []).map((s) => s.id));
    const seen = new Set();
    for (const p of f.data.parts || []) {
      const say = (msg, warn) => out.push({ file: f.file, msg: `${p.id}: ${msg}`, warn });
      if (seen.has(p.id)) say('listed twice');
      if (f.kind === 'accessories' && !p.group) say('an accessory needs a group');
      const boardGroup = ['toolhead-boards', 'add-ons', 'computers', 'hats', 'screens', 'board-software', 'smoothie-designs'].includes(p.group);
      if (f.kind === ELECTRONICS) electronicsProblems(f, p, say);
      else if (p.group && !(f.kind === 'accessories' ? !boardGroup : f.kind === 'boards' && boardGroup)) say(`the group ${p.group} does not belong to ${f.kind}`);
      seen.add(p.id);
      for (const id of [...(p.sources || []), ...(p.based_on || []).flatMap((b) => b.sources || []), ...(p.facts || []).flatMap((x) => x.sources || []), ...(p.revisions || []).flatMap((x) => x.sources || [])]) if (!ids.has(id)) say(`unknown source "${id}"`);
      for (const b of p.based_on || []) if (b.part && !keys.has(partRef(f.kind, b.part))) say(`based_on "${b.part}" has no entry yet`, true);
      for (const m of p.used_in || []) if (/^[a-z0-9-]+\/[a-z0-9-]+$/.test(m) && !machineIndex.has(m)) say(`used_in "${m}" has no page yet`, true);
    }
  }
  return out;
}

// Pictures in one folder with the same content under two names: at least one of them shows the wrong thing.
export function samePictures(dir) {
  const seen = new Map(), out = [];
  for (const n of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => !x.startsWith('.')).sort() : []) {
    const sum = sha256File(path.join(dir, n));
    if (seen.has(sum)) out.push([seen.get(sum), path.join(dir, n)]); else seen.set(sum, n);
  }
  return out;
}

// What only hobby electronics has: revisions in order, facts that say where they come from, and a free licence for every photo.
function electronicsProblems(f, p, say) {
  const dates = (p.revisions || []).map((r) => r.date).filter(Boolean);
  if (dates.some((d, i) => i && d < dates[i - 1])) say('revisions must be oldest first');
  for (const x of p.facts || []) if (!x.sources?.length) say(`fact "${x.label}" has no source`);
  for (const b of p.based_on || []) if (b.part && partRef(f.kind, b.part) === `${f.kind}/${f.maker}/${p.id}`) say('based_on names itself');
  const photo = partPhoto(f.kind, f.maker, p.id);
  if (photo && !p.photo) say('the picture needs `photo` with licence, credit and url');
  if (p.photo && !photo) say('`photo` is filled in but there is no picture');
  if (p.photo && !/^(CC0|public domain|CC[ -]BY(-SA)?)([ -][\d.]+)?$/i.test(p.photo.licence)) say(`photo licence "${p.photo.licence}" is not CC0, public domain, CC BY or CC BY-SA`);
}

function checkFieldsDictionary(err) {
  const file = path.join(ROOT, 'schema', 'fields.yaml');
  const fields = readYaml(file);
  const machine = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema', 'machine.schema.json'), 'utf8'));
  for (const group of ['specs', 'electronics']) {
    const inSchema = Object.keys(machine.properties[group].properties);
    const inFields = Object.keys(fields[group] || {});
    for (const k of inSchema) if (!inFields.includes(k)) err(file, `${group}.${k} is in the machine schema but has no label`);
    for (const k of inFields) if (!inSchema.includes(k)) err(file, `${group}.${k} has a label but is not in the machine schema`);
  }
  for (const k of machine.properties.kinematics.enum) if (!fields.kinematics?.[k]) err(file, `kinematics.${k} has no label`);
  for (const k of ['released', 'discontinued', 'price', 'kinematics', 'frame']) if (!fields.identity?.[k]) err(file, `identity.${k} has no label`);
}

function dupes(list) {
  const seen = new Set();
  const out = new Set();
  for (const x of list) (seen.has(x) ? out : seen).add(x);
  return [...out];
}

/** A list of files (files.yaml, or the files of a community build) with what `dir` stores of them in files/ and thumbs/. Returns the ids. */
function checkFileList(data, file, dir, { check, err, checkFiles }) {
  const fileIds = new Set();
  const listedPaths = new Set();
  if (data) {
    check('files', data, file);
    const list = data.files || [];
    dupes(list.map((f) => f.id)).forEach((x) => err(file, `duplicate file id "${x}"`));
    for (const f of list) {
      fileIds.add(f.id);
      for (const s of f.storage || []) {
        if (s.type !== 'repo') continue;
        const p = path.join(dir, s.path);
        listedPaths.add(path.normalize(p));
        if (!fs.existsSync(p)) {
          err(file, `file "${f.id}": ${s.path} does not exist`);
          continue;
        }
        if (!checkFiles) continue;
        const size = fs.statSync(p).size;
        if (f.size !== undefined && f.size !== size) err(file, `file "${f.id}": size is ${size}, the list says ${f.size}`);
        if (f.sha256) {
          const sum = sha256File(p);
          if (sum !== f.sha256) err(file, `file "${f.id}": sha256 is ${sum}, the list says ${f.sha256}`);
        } else err(file, `file "${f.id}" is stored in the repo but has no sha256`);
      }
      if (f.cad_origin === 'unofficial' && f.status === 'archived' && !f.cad_check) err(file, `file "${f.id}": unofficial CAD is published only after a check against the real machine; add cad_check, or use status "pending" (docs/cad.md)`);
      if (f.status === 'archived' && !(f.storage || []).some((s) => s.type !== 'origin')) err(file, `file "${f.id}" is "archived" but has no copy of ours (repo, release, ia or git-mirror)`);
    }
  }
  const own = (sub) => (fs.existsSync(path.join(dir, sub)) ? path.join(dir, sub) : null);
  if (own('files')) for (const p of walk(own('files'))) if (!listedPaths.has(path.normalize(p))) err(p, 'this file is not listed in files.yaml (every archived file needs its licence and checksum)');
  // Small pictures for the file lists: thumbs/<file id>.webp
  if (own('thumbs')) for (const f of fs.readdirSync(own('thumbs'))) {
    const at = path.join(own('thumbs'), f);
    if (!f.endsWith('.webp') || !fileIds.has(f.slice(0, -5))) err(at, 'this picture belongs to no file: name it <id in files.yaml>.webp');
    else if (fs.statSync(at).size > 100e3) err(at, 'a file picture is 100 kB at most (tools/file-pictures.py makes them)');
  }
  return fileIds;
}

/** community/<id>.yaml: a printer somebody designed and built that was never a product or a widely built design. */
function validateBuild(c, { check, err, checkFiles, machineIndex, checkPhotos }) {
  const d = c.data;
  check('community', d, c.file);
  if (d.id !== c.id) err(c.file, `id "${d.id}" must match the file name "${c.id}"`);
  const sources = new Set((d.sources || []).map((s) => s.id));
  dupes((d.sources || []).map((s) => s.id)).forEach((x) => err(c.file, `duplicate source id "${x}"`));
  for (const ref of factRefs({ ...d, sources: undefined, files: undefined, photos: undefined })) if (!sources.has(ref)) err(c.file, `unknown source "${ref}"`);
  for (const b of d.based_on || []) if (b.machine && !machineIndex.has(b.machine)) err(c.file, `based_on "${b.machine}" has no page`);
  const own = path.join(c.dir, c.id);
  // Paths in the file list are relative to community/; only this build's own folder is looked through for strays.
  for (const f of d.files || []) for (const s of f.storage || []) if (s.type === 'repo' && !s.path.startsWith(`${c.id}/files/`)) err(c.file, `file "${f.id}": store it in ${c.id}/files/`);
  checkFileList({ files: (d.files || []).map((f) => ({ ...f, storage: (f.storage || []).map((s) => (s.type === 'repo' ? { ...s, path: s.path.slice(c.id.length + 1) } : s)) })) }, c.file, own, { check, err, checkFiles });
  if (d.photos) checkPhotos({ file: c.file, data: { photos: d.photos } }, own, sources);
}

function validateMachine(b, m, { check, err, warn, checkFiles, machineIndex, checkPhotos }) {
  const d = m.data;
  check('machine', d, m.file);
  if (d.id !== m.id) err(m.file, `id "${d.id}" must match the folder name "${m.id}"`);
  if (d.brand !== b.id) err(m.file, `brand "${d.brand}" must match the brand folder "${b.id}"`);
  if (b.data && typeof d.name === 'string' && d.name.toLowerCase().startsWith(b.data.name.toLowerCase() + ' ')) err(m.file, `name "${d.name}" repeats the brand; pages show "${b.data.name} ${d.name}". Use "${d.name.slice(b.data.name.length + 1)}".`);
  const sourceIds = (d.sources || []).map((s) => s.id);
  dupes(sourceIds).forEach((x) => err(m.file, `duplicate source id "${x}"`));
  const sources = new Set(sourceIds);
  for (const ref of factRefs({ ...d, sources: undefined })) if (!sources.has(ref)) err(m.file, `unknown source "${ref}"`);
  for (const k of ['predecessor', 'successor']) if (d[k] && !machineIndex.has(`${b.id}/${d[k]}`)) err(m.file, `${k} "${d[k]}" has no machine folder in ${b.id}`);
  if (d.built_on?.machine && !machineIndex.has(d.built_on.machine)) warn(m.file, `built_on "${d.built_on.machine}" has no page yet`);
  if (d.drawing && !fs.existsSync(path.join(m.dir, d.drawing))) err(m.file, `drawing ${d.drawing} does not exist`);
  else if (d.drawing && /\.svg$/.test(d.drawing) && !/<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(fs.readFileSync(path.join(m.dir, d.drawing), 'utf8'))) err(m.file, `drawing ${d.drawing} needs xmlns="http://www.w3.org/2000/svg" on <svg>, or it won't load as an image`);
  // CAD models: every version's file exists, every .sc in model/ is listed, and references resolve.
  const versions = d.model?.versions || [];
  dupes(versions.map((v) => v.id)).forEach((x) => err(m.file, `duplicate model version id "${x}"`));
  dupes(versions.map((v) => v.file)).forEach((x) => err(m.file, `two model versions use ${x}`));
  const variantIds = new Set((d.variants || []).map((v) => v.id));
  for (const v of versions) {
    if (v.file && !fs.existsSync(path.join(m.dir, v.file))) err(m.file, `model ${v.file} does not exist`);
    for (const x of v.variants || []) if (!variantIds.has(x)) err(m.file, `model version "${v.id}": unknown variant "${x}"`);
    if (v.based_on) {
      const src = (m.files?.data.files || []).find((f) => f.id === v.based_on);
      if (!src) err(m.file, `model version "${v.id}": based_on "${v.based_on}" is not in files.yaml`);
      else if (/^CC-BY-SA/.test(src.licence) && !/^CC-BY-SA/.test(v.licence || '')) err(m.file, `model version "${v.id}": made from ${src.licence} CAD, so its licence must be CC-BY-SA too, not ${v.licence}`);
    }
    // Anything not made from the maker's own CAD needs a check against the real machine before it counts as done.
    if (!isOfficial(v, m.files?.data.files) && !v.checked) (d.model.status === 'done' ? err : warn)(m.file, `model version "${v.id}" is not made from the maker's CAD and has no "checked" entry yet (docs/cad.md)`);
    if (v.kind === 'factory' && !v.based_on) err(m.file, `model version "${v.id}": a factory model needs based_on, the maker's CAD file in files.yaml`);
  }
  for (const x of simulationProblems(path.join(m.dir, 'simulation'))) err(x.file, x.msg);
  const modelDir = path.join(m.dir, 'model');
  if (fs.existsSync(modelDir)) for (const f of fs.readdirSync(modelDir)) if (f.endsWith('.sc') && !versions.some((v) => v.file === `model/${f}`)) err(m.file, `model/${f} is not listed in model.versions`);

  const fileIds = checkFileList(m.files?.data, m.files?.file, m.dir, { check, err, checkFiles });
  if (d.firmware) for (const fw of Object.values(d.firmware)) if (fw.rollback_file && !fileIds.has(fw.rollback_file)) err(m.file, `rollback_file "${fw.rollback_file}" is not in files.yaml`);

  // A page describes the stock machine and its mods, never one owner's machine and its state.
  if (fs.existsSync(path.join(m.dir, 'units'))) err(path.join(m.dir, 'units'), 'units/ is not part of the archive: cite what a stock machine measured as a "measured" source instead');
  // Mods
  for (const mod of m.mods) {
    check('mod', mod.data, mod.file);
    if (`${mod.data.id}.yaml` !== path.basename(mod.file) && `${mod.data.id}.yml` !== path.basename(mod.file)) err(mod.file, `id "${mod.data.id}" must match the file name`);
    for (const f of mod.data.files || []) if (!fileIds.has(f)) err(mod.file, `file "${f}" is not in files.yaml`);
  }
  if (m.modLinks) check('mod-links', m.modLinks.data, m.modLinks.file);
  for (const x of modLinkProblems(m, machineIndex)) err(x.file, x.msg);
  // Photos
  if (m.photos) checkPhotos(m.photos, m.dir, sources);
  const unsourced = countFacts(d).needs;
  if (unsourced) warn(m.file, `${unsourced} fact(s) need a source`);
}

/** True when a model version was made from CAD that the maker (or the open project) drew. */
export const isOfficial = (v, files = []) => v.kind !== 'modelled' && files.some((f) => f.id === v.based_on && f.cad_origin === 'official');

export function countFacts(d) {
  let total = 0;
  let needs = 0;
  const visit = (group) => {
    for (const f of Object.values(group || {})) {
      if (!f || typeof f !== 'object' || !('confidence' in f)) continue;
      total++;
      if (f.confidence === 'needs-source') needs++;
    }
  };
  visit(d.specs);
  visit(d.electronics);
  visit({ released: d.released, price: d.price, discontinued: d.discontinued });
  return { total, needs, sourced: total - needs };
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  let result;
  try {
    result = validate();
  } catch (e) {
    console.error(`${e.file ? rel(e.file) + ': ' : ''}${e.message}`);
    process.exit(1);
  }
  const gh = !!process.env.GITHUB_ACTIONS;
  for (const w of result.warnings) console.log(gh ? `::warning file=${w.file}::${w.msg}` : `warning  ${w.file}: ${w.msg}`);
  for (const e of result.errors) console.log(gh ? `::error file=${e.file}::${e.msg}` : `error    ${e.file}: ${e.msg}`);
  const brands = loadAll();
  const machines = brands.reduce((n, b) => n + b.machines.length, 0);
  console.log(`\n${result.errors.length} error(s), ${result.warnings.length} warning(s) in ${brands.length} brand(s), ${machines} machine(s).`);
  process.exit(result.errors.length ? 1 : 0);
}
