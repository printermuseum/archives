#!/usr/bin/env node
// Reads an archive issue (made from one of the .github/ISSUE_TEMPLATE forms) and writes the bot's reply:
// the fields it parsed, what is still missing, and for a new machine a draft machine.yaml checked against
// the schema. The workflow .github/workflows/issue-bot.yml posts it as one comment it keeps updated.
//
//   node tools/issue-check.mjs EVENT.json            (a GitHub "issues" event payload)
//   node tools/issue-check.mjs --body FILE --label new-machine
import fs from 'node:fs';
import YAML from 'yaml';
import { makeAjv } from './validate.mjs';
import { loadAll } from './lib/data.mjs';

export const MARKER = '<!-- printer-archives-issue-bot -->';

/** Splits an issue-form body into { "Label": "value" }. Empty answers become ''. */
export function parseForm(body) {
  const out = {};
  const parts = (body || '').replace(/\r\n/g, '\n').split(/^### /m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const label = (nl === -1 ? part : part.slice(0, nl)).trim();
    let value = nl === -1 ? '' : part.slice(nl + 1).trim();
    if (value === '_No response_' || value === 'None') value = '';
    out[label === 'Licence' ? 'License' : label] = value;   // issues opened before 2027 have the other spelling
  }
  return out;
}

const slug = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

const KINEMATICS = {
  'Cartesian, bed on Y': 'cartesian-bed-y',
  'Cartesian, bed on Z': 'cartesian-bed-z',
  CoreXY: 'corexy',
  'CoreXZ, bed on Y': 'corexz',
  'H-bot': 'hbot',
  Delta: 'delta',
  Polar: 'polar',
  SCARA: 'scara',
  'Belt (infinite Z)': 'belt',
  'Resin vat': 'resin-vat',
  Other: 'other',
};

const URL_RE = /https?:\/\/[^\s)>\]]+/g;

/** What each form needs before a pull request makes sense, and what helps. */
export const RULES = {
  'new-machine': {
    required: ['Brand', 'Model', 'Kinematics', 'Sources'],
    wanted: ['Released', 'Build volume (mm)', 'Other stock specs', 'Files you have', 'Photos'],
  },
  'new-brand': { required: ['Name', 'Kind', 'Status', 'Sources'], wanted: ['Country and city', 'Founded / closed', 'Founders', 'Models', 'Links'] },
  'fix-fact': { required: ['Page', 'What is wrong', 'How do you know?'], wanted: ['What the page says now', 'Correct value'] },
  request: { required: ['Brand', 'Model'], wanted: ['Links', 'Can you help?'] },
  'add-cad': { required: ['Machine', 'Who drew it?', 'Files', 'What it covers', 'License', 'Where it came from'], wanted: ['Credit'] },
  'add-files': { required: ['Machine', 'Files', 'License', 'Where it came from'], wanted: ['Verified against'] },
  'add-photo': { required: ['Machine', 'Photo link', 'License', 'Credit'], wanted: ['Notes'] },
  'add-mod': { required: ['Machine', 'Mod name', 'Author', 'Type', 'Can it be undone?', 'What it does'], wanted: ['Based on', 'How to go back to stock', 'Steps', 'Links and files'] },
};

/** The form an issue came from. People and agents without write access can't set labels, so the headings decide. */
export function kindOf(form, labels = []) {
  const byLabel = Object.keys(RULES).find((k) => labels.includes(k));
  if (byLabel) return byLabel;
  const heads = Object.keys(form);
  const fits = Object.entries(RULES).filter(([, x]) => x.required.every((h) => heads.includes(h)));
  return fits.sort((a, b) => b[1].required.length - a[1].required.length)[0]?.[0];
}

// What people type is shown back inert: no pings, no HTML, no broken table cells.
const inert = (s) => s.replace(/@/g, '@\u200b').replace(/</g, '&lt;').replace(/\|/g, '\\|');

/** brand/printer from a page address or a plain key. */
export const pageKey = (s) => (s || '').trim().replace(/^https?:\/\/[^/]+\//, '').replace(/^archives\//, '').replace(/(index\.md|#.*|\?.*)$/, '').replace(/\/$/, '').toLowerCase();

// What each form starts its title with, and the answers that make the rest of it.
const TITLES = {
  request: ['request', (f) => [f.Brand, f.Model]],
  'new-machine': ['machine', (f) => [f.Brand, f.Model]],
  'new-brand': ['brand', (f) => [f.Name]],
  'fix-fact': ['fix', (f) => [pageKey(f.Page), f['What is wrong']], ': '],
  'add-files': ['files', (f) => [pageKey(f.Machine)]],
  'add-cad': ['cad', (f) => [pageKey(f.Machine), f['What it covers']], ': '],
  'add-photo': ['photo', (f) => [pageKey(f.Machine)]],
  'add-mod': ['mod', (f) => [pageKey(f.Machine), f['Mod name']], ': '],
};

/** A title made from the answers, or '' when the person wrote their own (or there is nothing to make one from). */
export function titleFor(form, kind, now = '') {
  const left = now.replace(/^\s*\[\w+\]/, '').replace(/<(brand|model|printer|machine|what|what is wrong|what it is about|mod)>/gi, '').replace(/[\s:]+/g, '');
  if (left || !TITLES[kind]) return '';
  const [tag, parts, sep = ' '] = TITLES[kind];
  const line = (s) => (s || '').split('\n')[0].replace(/[<>@`\p{Cc}]/gu, '').replace(/\s+/g, ' ').trim();
  const text = parts(form).map(line).filter(Boolean).join(sep).slice(0, 100).trim();
  return text && `[${tag}] ${text}` !== now ? `[${tag}] ${text}` : '';
}

export function draftMachine(f) {
  const brand = slug(f.Brand);
  const id = slug(f.Model);
  const urls = [...new Set((f.Sources || '').match(URL_RE) || [])];
  const sources = urls.map((url, i) => ({ id: `s${i + 1}`, title: new URL(url).hostname.replace(/^www\./, ''), url, kind: 'community' }));
  const srcRefs = sources.length ? sources.map((s) => s.id) : undefined;
  const fact = (value, extra = {}) => ({ value, confidence: srcRefs ? 'sourced' : 'needs-source', ...(srcRefs ? { sources: srcRefs } : {}), note: 'From the issue; check which source says this.', ...extra });
  const m = {
    id,
    brand,
    name: f.Model?.trim(),
    ...(f['Other names'] ? { aliases: f['Other names'].split(',').map((s) => s.trim()).filter(Boolean) } : {}),
    summary: `TODO: two or three sentences on the ${f.Brand} ${f.Model} as it shipped.`,
    kinematics: KINEMATICS[f.Kinematics] || 'other',
    specs: {},
    model: { status: 'wanted' },
    sources: sources.length ? sources : [{ id: 's1', title: 'TODO: a source', kind: 'community' }],
  };
  const year = (f.Released || '').match(/\d{4}(-\d{2})?/);
  if (year) m.released = fact(year[1] ? year[0] : Number(year[0]));
  const bv = (f['Build volume (mm)'] || '').match(/(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)/);
  if (bv) m.specs.build_volume = fact({ x: +bv[1], y: +bv[2], z: +bv[3] }, { display: `${bv[1]} × ${bv[2]} × ${bv[3]} mm`, unit: 'mm' });
  return { path: `brands/${brand}/${id}/machine.yaml`, data: m };
}

const squash = (s) => slug(s).replace(/-/g, '');

/** The printer an issue is about, by its name, its page name or another name it is known by. */
export function findMachine(brand, model) {
  const want = squash(model);
  return brand?.machines.find((m) => [m.id, m.data.name, ...(m.data.aliases || [])].some((n) => squash(n) === want));
}

/** What a printer's page has and what it still wants. The request stays open until all of it is good. */
export function progress(m) {
  const d = m.data;
  const files = m.files?.data.files || [];
  const held = files.filter((f) => f.status === 'archived');
  const s = d.specs || {};
  const wantSpecs = { build_volume: 'build volume', bed: 'bed', nozzle: 'nozzle', filament: 'filament size', extruder: 'extruder', hotend: 'hot end', max_hotend_temp: 'top hot end temperature', weight: 'weight', footprint: 'outside size' };
  if (d.kinematics === 'resin-vat') for (const k of ['nozzle', 'filament', 'extruder', 'hotend', 'max_hotend_temp', 'bed']) delete wantSpecs[k];
  const noSpec = Object.entries(wantSpecs).filter(([k]) => !s[k]).map(([, v]) => v);
  const weak = [];
  const look = (x, at) => {
    if (!x || typeof x !== 'object') return;
    if (['needs-source', 'disputed'].includes(x.confidence)) weak.push(at.replace(/_/g, ' '));
    else for (const [k, v] of Object.entries(x)) if (k !== 'sources') look(v, Array.isArray(x) ? at : k);
  };
  look(d, '');
  const kind = (...k) => held.some((f) => k.includes(f.kind));
  return [
    ['A page with its history and sources', true],
    ['A clean picture of a stock one', Boolean(m.photos?.data.photos?.some((p) => p.background !== 'scene'))],
    [`Stock specifications${noSpec.length ? `: still wanted ${noSpec.join(', ')}` : ''}`, !noSpec.length],
    [`Every fact confirmed${weak.length ? `: to check ${[...new Set(weak)].slice(0, 8).join(', ')}` : ''}`, !weak.length],
    ['Which control board and electronics it uses', Boolean(d.electronics && Object.keys(d.electronics).length)],
    ['Firmware, saved in the archive', kind('firmware', 'source')],
    ['Manual or assembly guide, saved', kind('manual', 'docs')],
    ["The maker's design files, saved", files.some((f) => f.status === 'archived' && ['cad', 'hardware'].includes(f.kind))],
    ['A complete 3D model', d.model?.status === 'done'],
  ];
}

const OPEN_UNTIL = 'This issue stays open until the printer is fully covered and everyone here agrees it is, you included. Anyone can add facts, measurements, photos, files or corrections in a comment, at any time. We post here as the page grows.';

export function report({ body, labels, title }) {
  const form = parseForm(body);
  const kind = kindOf(form, labels);
  const lines = [MARKER];
  if (!kind) {
    lines.push('This issue was not made from one of the forms here, so there is nothing for the bot to check.');
    return { text: lines.join('\n'), ready: false };
  }
  const rule = RULES[kind];
  const unofficial = kind === 'add-cad' && /unofficial/.test(form['Who drew it?'] || '');
  const missing = [...rule.required, ...(unofficial ? ['How the sizes were found', 'Checked sizes'] : [])].filter((k) => !form[k]);
  const wanted = rule.wanted.filter((k) => !form[k]);
  const asked = form.Sources ?? form['How do you know?'];
  const sourcesText = asked || '';
  const nUrls = (sourcesText.match(URL_RE) || []).length;

  lines.push(`**Archive bot** · form: \`${kind}\``, '');
  lines.push('| Field | Parsed |', '|---|---|');
  for (const [k, v] of Object.entries(form)) {
    if (/^Checks$|^Stock\??$/.test(k)) continue;
    const shown = v ? inert(v.split('\n')[0].slice(0, 90)) + (v.includes('\n') || v.length > 90 ? ' …' : '') : '—';
    lines.push(`| ${inert(k.slice(0, 60))} | ${shown} |`);
  }
  lines.push('');
  if (missing.length) lines.push(`**Still needed before a pull request:** ${missing.join(', ')}.`);
  if (wanted.length) lines.push(`**Would help:** ${wanted.join(', ')}.`);
  if (asked && nUrls === 0 && !/measur|my unit|manual/i.test(sourcesText)) {
    lines.push('**Sources:** no link found. A fact without a source is shown as "needs source".');
  }

  const brands = loadAll();
  if (kind === 'new-machine' && form.Brand && form.Model) {
    const draft = draftMachine(form);
    const brand = brands.find((b) => b.id === draft.data.brand);
    if (!brand) lines.push(`\n**Brand:** \`${draft.data.brand}\` is not in the archive yet, so a New brand issue is needed too.`);
    else if (brand.machines.some((m) => m.id === draft.data.id)) lines.push(`\n**Already archived:** \`${draft.path}\` exists. Is this a variant, or a fix to that page?`);
    const ajv = makeAjv();
    const v = ajv.getSchema('https://printermuseum.xyz/schema/machine.schema.json');
    const ok = v(draft.data);
    lines.push('', `<details><summary>Draft <code>${draft.path}</code> (${ok ? 'passes the schema' : 'schema problems: ' + v.errors.length})</summary>`, '', '```yaml', YAML.stringify(draft.data).trim(), '```', '', '</details>');
  }
  if (kind === 'request' && form.Brand && form.Model) {
    const brand = brands.find((b) => b.id === slug(form.Brand) || squash(b.data?.name) === squash(form.Brand));
    const m = findMachine(brand, form.Model);
    if (m) {
      lines.push('', `**The page:** https://printermuseum.xyz/${brand.id}/${m.id}/`, '', '**How far it is:**', '');
      for (const [what, done] of progress(m)) lines.push(`- [${done ? 'x' : ' '}] ${what}`);
    } else lines.push('', brand ? `We have [other printers from this brand](https://printermuseum.xyz/${brand.id}/), but not this one yet.` : 'This brand is new to the archive.');
  }
  const about = form.Page || form.Machine;
  if (['fix-fact', 'add-cad', 'add-files', 'add-photo', 'add-mod'].includes(kind) && about) {
    const [bid, mid] = pageKey(about).split('/');
    const brand = brands.find((b) => b.id === bid);
    if (brand?.machines.some((m) => m.id === mid)) lines.push('', `Data: \`brands/${bid}/${mid}/\`.`);
    else if (brand && !mid) lines.push('', `Data: \`brands/${bid}/brand.yaml\`.`);
    else if (!/^(parts|software|years|files|brands|compare)(\/|$)/.test(pageKey(about))) lines.push('', 'Could not match this to a printer; use the page address or `brand/printer`, e.g. `printrbot/simple-pro`.');
  }
  if (unofficial) lines.push('', 'This is unofficial CAD, so someone compares it with a real stock machine or the maker\'s drawings before we publish it. [What we check](https://github.com/printermuseum/archives/blob/main/docs/cad.md).');
  const ready = missing.length === 0;
  const go = { request: `✅ Thanks, it is on the list. ${OPEN_UNTIL}`, 'fix-fact': '✅ Enough to check. A maintainer will compare it with the source.', 'add-cad': unofficial ? '✅ Enough to start the check.' : '✅ Everything required is here.' };
  lines.push('', ready ? go[kind] || '✅ Everything required is here. A maintainer (or you) can open the pull request.' : 'Edit the issue to fill these in; this comment updates itself.');
  return { text: lines.join('\n'), ready, kind, missing, unofficial, title: titleFor(form, kind, title) };
}

if (import.meta.url === `file://${process.argv[1]}` && process.argv[2] === '--requests') {
  // --requests ISSUES.json: the replies for all open requests, after the data changed. [{ number, body }] in and out.
  const all = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  process.stdout.write(JSON.stringify(all.map((i) => ({ number: i.number, body: report({ body: i.body, labels: ['request'], title: i.title }).text }))));
} else if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  let body;
  let labels = [];
  let title;
  if (args[0] === '--body') {
    body = fs.readFileSync(args[1], 'utf8');
    labels = args.includes('--label') ? [args[args.indexOf('--label') + 1]] : [];
  } else {
    const ev = JSON.parse(fs.readFileSync(args[0] || process.env.GITHUB_EVENT_PATH, 'utf8'));
    body = ev.issue.body;
    title = ev.issue.title;
    labels = ev.issue.labels.map((l) => (typeof l === 'string' ? l : l.name));
  }
  const r = report({ body, labels, title });
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `kind=${r.kind || ''}\nready=${Boolean(r.ready)}\nunofficial=${Boolean(r.unofficial)}\ntitle=${r.title || ''}\n`);
  process.stdout.write(r.text + '\n');
}
