#!/usr/bin/env node
// Builds the website from the JSON API. It reads only the API (never the YAML), so the site can be redesigned or
// replaced without touching the data.   node site/build.mjs <api dir> <out dir>
// SITE_BASE: path the site is served under (default /archives/). Pages are plain HTML; site.js only adds filtering,
// sorting and search.
import { markdown, anchor } from './md.mjs';
import { needsSave, TEXT_KINDS, OFFSITE } from '../tools/lib/offsite.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { form, cadWords, machineMd, brandMd, partsMd, partMd, printersMd, llms, communityMd, modsMd, GROUPS, BOARDGROUPS, SOFTWARE } from './agents.mjs';

const [api, out] = process.argv.slice(2);
if (!api || !out) throw new Error('usage: build.mjs <api dir> <out dir>');
const BASE = process.env.SITE_BASE || '/archives/';
const here = import.meta.dirname;
const read = (p) => JSON.parse(fs.readFileSync(path.join(api, p), 'utf8'));
const readIf = (p) => (fs.existsSync(path.join(api, p)) ? read(p) : null);
const idx = read('index.json');
const F = idx.fields;
const REPO = idx.repo_url || 'https://github.com/printermuseum/archives';
const SITE = (idx.site_url || `http://127.0.0.1${BASE}`).replace(/\/$/, '');
const AGENT = 'https://github.com/printermuseum/agent';
const FEEDBACK = (process.env.FEEDBACK_URL || '').replace(/\/+$/, ''); // the vote and note box, docs/feedback.md; empty: links to GitHub only
const ask = (template, fields) => esc(form(REPO, template, fields));
const write = (p, s) => { const f = path.join(out, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const apiUrl = (p) => (/^https?:/.test(p) ? p : `${BASE}api/v1/${p}`);
// site.js saves these itself: a big download that GitHub would show as text, and a STEP file stored compressed.
const save = (u) => (u.startsWith(`${BASE}api/v1/assets/`) && u.endsWith('.step.gz') ? ' data-save title="Without scripts you get this file packed (.gz)"' : idx.files_url && u.startsWith(idx.files_url) && needsSave(u) ? ' data-save' : '');
const inline = (s) => esc(s).replace(/\[([^\]]+)\]\((\/|https:\/\/)([^\s)]+)\)/g, (all, t, at, to) => `<a href="${at === '/' ? BASE : at}${to}">${t}</a>`).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s.,;:)]|$)/g, '$1<em>$2</em>');
// A small part of Markdown: paragraphs, ### headings, numbered and dashed lists.
const block = (p) => {
  const h = p.match(/^#{2,4} +(.+)$/);
  if (h) return `<h3>${inline(h[1])}</h3>`;
  for (const [tag, mark] of [['ol', /^\d+\. +/], ['ul', /^[-*] +/]]) {
    if (!mark.test(p)) continue;
    const items = p.split('\n').reduce((all, l) => { if (mark.test(l)) all.push(l.replace(mark, '')); else all.push(`${all.pop()} ${l.trim()}`); return all; }, []);
    return `<${tag}>${items.map((l) => `<li>${inline(l)}</li>`).join('')}</${tag}>`;
  }
  return `<p>${inline(p)}</p>`;
};
const paras = (s) => (s || '').split(/\n\s*\n/).filter((p) => p.trim()).map((p) => block(p.trim())).join('');
const OPENHW = { full: 'Open hardware', partial: 'Partly open hardware', board: 'Open mainboard' }; // none and unknown get no label
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const kb = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

// ---- Pictures: trimmed to the printer itself, so every machine stands on the same floor line.
const cut = new Map();
async function picture(src, size) {
  if (!src) return null;
  const key = `${src}@${size}`;
  if (cut.has(key)) return cut.get(key);
  const file = path.join(api, src);
  const name = `img/${src.replace(/^assets\/brands\//, '').replace(/\/photos\//, '-').replace(/\//g, '-').replace(/\.\w+$/, '')}-${size}.webp`;
  fs.mkdirSync(path.join(out, 'img'), { recursive: true });
  const kept = path.join(here, '..', '.cache', 'img', `${crypto.createHash('sha256').update(`2:${size}:`).update(fs.readFileSync(file)).digest('hex').slice(0, 24)}.webp`);
  if (fs.existsSync(kept)) {
    fs.copyFileSync(kept, path.join(out, name));
    const d = await sharp(kept).metadata();
    const p = { url: BASE + name, w: d.width, h: d.height };
    cut.set(key, p);
    return p;
  }
  // Flattened first: sharp trims before it flattens, and a clear margin would stay.
  let img = sharp(await sharp(file).rotate().flatten({ background: '#fff' }).toBuffer());
  try {
    // A light, even studio background becomes plain white; anything else is left alone.
    const { data, info } = await sharp(file).rotate().flatten({ background: '#fff' }).resize(60, 60, { fit: 'fill' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
    const at = (x, y) => [0, 1, 2].map((c) => data[(y * info.width + x) * info.channels + c]);
    const corners = [at(1, 1), at(58, 1), at(1, 58), at(58, 58)];
    const low = [0, 1, 2].map((c) => Math.min(...corners.map((q) => q[c])));
    const high = [0, 1, 2].map((c) => Math.max(...corners.map((q) => q[c])));
    if (Math.min(...low) > 185 && Math.min(...low) < 250 && low.every((v, c) => high[c] - v < 40)) img = sharp(await img.linear(low.map((v) => 255 / (v - 4)), [0, 0, 0]).toBuffer());
    img = sharp(await img.trim({ background: '#ffffff', threshold: 14 }).toBuffer());
  } catch { img = sharp(await sharp(file).rotate().flatten({ background: '#fff' }).toBuffer()); }
  const r = await img.resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toFile(path.join(out, name));
  fs.mkdirSync(path.dirname(kept), { recursive: true });
  fs.copyFileSync(path.join(out, name), kept);
  const p = { url: BASE + name, w: r.width, h: r.height };
  cut.set(key, p);
  return p;
}

// ---- Who made a file, and viewers that load nothing until they are pressed.
const badge = (b) => (b ? ` <span class="badge ${b.kind}">${esc(b.label)}</span>` : '');
const KEY = { official: 'the maker published it', ours: 'we made it', community: 'somebody else made it' };
const badgeKey = (badges) => {
  const kinds = Object.keys(KEY).filter((k) => badges.some((b) => b?.kind === k));
  return kinds.length ? `<p class="quiet badgekey">${kinds.map((k) => `<span><span class="badge ${k}">${k === 'official' ? 'Official source' : k === 'ours' ? 'Built by us' : 'Community'}</span> ${KEY[k]}</span>`).join('')}</p>` : '';
};
const mb = (n) => (n ? ` (${kb(n)})` : '');
// One file in a list, the same on every page: a snapshot of what is in it (CAD, drawings, documents), or else an icon for its type.
const ICON = { firmware: 'firmware', source: 'code', profile: 'settings', config: 'settings', docs: 'document', manual: 'document', cad: 'cad', drawing: 'drawing', hardware: 'hardware', schematic: 'electronics', 'parts-list': 'list', image: 'disc', software: 'program' };
const TYPE = [[/\.(sc|step|stp|stl|3mf|igs|iges|glb|f3d|scad)$/i, 'cad'], [/\.(dxf|dwg)$/i, 'drawing'], [/\.(hex|bin|uf2)$/i, 'firmware'], [/\.(kicad_pcb|brd|pcbdoc)$/i, 'board'], [/\.(kicad_sch|sch|schdoc)$/i, 'electronics'], [/gerber/i, 'layers'], [/\.(csv|tsv|xlsx?)$/i, 'list'], [/\.(pdf|md|txt|docx?)$/i, 'document']];
const iconFor = (name, kind) => ICON[kind] || TYPE.find(([re]) => re.test(name))?.[1] || 'archive';
// who made an upgrade, its licence and where to get it
const MODS = readIf('mods.json') || {};
const MODKIND = [['hardware', 'Parts and hardware'], ['firmware', 'Firmware'], ['software', 'Software and settings']];
const modFrom = (x, m) => (x.based_on || []).map((b) => { const to = b.url || (b.machine ? `${BASE}${b.machine}/` : [...m.mods, ...(m.mod_links || [])].some((y) => y.id === b.mod) ? `#mod-${b.mod}` : ''); return to ? `<a href="${esc(to)}">${esc(b.name)}</a>` : esc(b.name); }).join(', ');
// Mods we only link to: a short list by kind. A long one stays folded, so the page keeps its length.
const byTitle = (a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
const modList = (list, m = { mods: [] }) => `<ul class="modlinks">${[...list].sort(byTitle).map((x) => `<li id="mod-${x.id}"><a href="${esc(x.url)}">${esc(x.title)}</a> <span class="by">by ${esc(x.author)}</span><p>${esc(x.summary)}</p>${x.based_on || x.licence || x.archive_url ? `<small>${[x.based_on ? `Based on ${modFrom(x, m)}` : '', x.licence ? `Licence: ${esc(x.licence)}` : '', x.archive_url ? `<a href="${esc(x.archive_url)}">Saved copy</a>` : ''].filter(Boolean).join('. ')}</small>` : ''}</li>`).join('')}</ul>`;
const modLinks = (m) => {
  const all = [...(m.mod_links || []), ...(m.general_mods || [])];
  return MODKIND.map(([k, name]) => {
    const list = all.filter((x) => x.type === k);
    if (!list.length) return '';
    return all.length > 10 ? `<details class="modkind"><summary>${name} (${list.length})</summary>${modList(list, m)}</details>` : `<h3>${name}</h3>${modList(list, m)}`;
  }).join('');
};
const modFoot = (x) => { const who = [x.author ? `By ${x.author}` : '', x.licence].filter(Boolean).map(esc).join('. '); const links = (x.links || []).map((l) => `<a href="${esc(l.url)}">${esc(l.title)}</a>`).join(', '); return who || links ? `<small class="modfoot">${who}${who && links ? '. ' : ''}${links}</small>` : ''; };
const fileRow = ({ url, name, file = '', about = '', small = [], mark, sum, kind, thumb, orig, gets = [] }) => `<li><span class="fpic${thumb ? ' shot' : ''}">${thumb ? `<img src="${esc(thumb)}" alt="" loading="lazy">` : `<svg aria-hidden="true"><use href="${BASE}files.svg#${iconFor(file || name, kind)}"/></svg>`}</span><div><span>${url ? `<a href="${esc(url)}"${save(url)}>${esc(name)}</a>` : `<b>${esc(name)}</b>`}${badge(mark)}</span>${about ? `<span>${esc(about)}</span>` : ''}${small.filter(Boolean).length || sum || orig ? `<small>${[...small.filter(Boolean).map(esc), ...(orig ? [`<a href="${esc(orig)}" aria-label="${esc(`${name}, original address`)}">original</a>`] : [])].join(', ')}${sum ? ` <details><summary>checksum</summary><code>${sum}</code></details>` : ''}</small>` : ''}${gets.length ? `<span class="gets">${gets.map(([u, l, n]) => `<a class="btn" href="${esc(u)}"${save(u)} aria-label="${esc(`${name}, ${l}`)}">${esc(l)}${n ? ` <small>${kb(n)}</small>` : ''}</a>`).join('')}</span>` : ''}</div></li>`;
// The button keeps what to load; site.js puts the viewer in the button's place.
const viewer = (kind, src, label, title, { picture: pic, from, links = [] } = {}) => `<div class="viewer ${kind}"><button type="button" data-view="${kind}" data-src="${esc(src.join(' '))}" data-title="${esc(title)}"${from ? ` data-from="${esc(from)}"` : ''}>${pic ? `<img src="${esc(pic)}" alt="" loading="lazy">` : ''}<span class="btn">${esc(label)}</span></button>${links.length ? `<noscript><p>${links.map((l) => `<a href="${esc(l.url)}">${esc(l.name)}</a>`).join(', ')}</p></noscript>` : ''}</div>`;

// ---- The picture that shows when a page is shared: up to four printers on the floor line, 1200 x 630 for every app.
const SHARE = { w: 1200, h: 630, floor: 504, top: 30, side: 50 };
// Every page has one, thousands in all: mozjpeg makes them a third smaller with no difference to see.
const CARD_JPEG = { quality: 80, mozjpeg: true };
async function shareCard(name, pics) {
  pics = pics.filter(Boolean).slice(0, 4);
  if (!pics.length) return null;
  const file = `img/share-${name.replace(/\//g, '-')}.jpg`;
  const slot = (SHARE.w - 2 * SHARE.side) / pics.length;
  const layers = await Promise.all(pics.map(async (p, i) => {
    const { data, info } = await sharp(path.join(out, p.url.slice(BASE.length))).resize({ width: Math.floor(slot - 16), height: SHARE.floor - SHARE.top, fit: 'inside' }).toBuffer({ resolveWithObject: true });
    return { input: data, left: Math.round(SHARE.side + slot * i + (slot - info.width) / 2), top: SHARE.floor - info.height };
  }));
  layers.push({ input: { create: { width: SHARE.w - 2 * SHARE.side, height: 4, channels: 3, background: '#17202a' } }, left: SHARE.side, top: SHARE.floor });
  layers.push({ input: path.join(here, 'static', 'share-strip.png'), left: 0, top: SHARE.h - 96 });
  await sharp({ create: { width: SHARE.w, height: SHARE.h, channels: 3, background: '#fff' } }).composite(layers).jpeg(CARD_JPEG).toFile(path.join(out, file));
  return BASE + file;
}
// A page without a picture of its own gets a card of words: who and when, the title, and one line about it.
const CARD_TITLE = path.join(here, 'fonts', 'card-title.ttf'); const CARD_TEXT = path.join(here, 'fonts', 'card-text.ttf');
const words = (text, font, size, colour, width) => sharp({ text: { text: `<span foreground="${colour}">${esc(text)}</span>`, font: `${font === CARD_TITLE ? 'Museum Card Title' : 'Museum Card Text'} ${size}`, fontfile: font, width, wrap: 'word', rgba: true } }).png().toBuffer({ resolveWithObject: true });
const firstLine = (s, max = 150) => { const all = String(s || '').replace(/\s+/g, ' ').trim(); const one = all.match(/^.{20,}?[.!?](?= [A-Z0-9]|$)/)?.[0] || all; return one.length <= max ? one : `${one.slice(0, max).replace(/[\s,;:.(]+\S*$/, '')}…`; };
async function wordCard(file, { over, title, text }) {
  const left = 70; const width = SHARE.w - 2 * left; const layers = [];
  const top = over ? await words(over, CARD_TEXT, 48, '#0b5fa8', width) : null;
  const low = text ? await words(firstLine(text), CARD_TEXT, 44, '#56616d', width) : null;
  const room = SHARE.floor - 80 - (top ? top.info.height + 30 : 0) - (low ? low.info.height + 38 : 0);
  let head;
  for (const size of [150, 124, 100, 84, 70, 58, 48]) { head = await words(title, CARD_TITLE, size, '#17202a', width); if (head.info.width <= width && head.info.height <= room) break; }
  const parts = [[top, 30], [head, 38], [low, 0]].filter(([x]) => x);
  let y = Math.round((SHARE.floor - parts.reduce((n, [x], i) => n + x.info.height + (i < parts.length - 1 ? parts[i][1] : 0), 0)) / 2);
  for (const [x, gap] of parts) { layers.push({ input: x.data, left, top: y }); y += x.info.height + gap; }
  layers.push({ input: { create: { width: SHARE.w - 2 * SHARE.side, height: 4, channels: 3, background: '#17202a' } }, left: SHARE.side, top: SHARE.floor });
  layers.push({ input: path.join(here, 'static', 'share-strip.png'), left: 0, top: SHARE.h - 96 });
  await sharp({ create: { width: SHARE.w, height: SHARE.h, channels: 3, background: '#fff' } }).composite(layers).jpeg(CARD_JPEG).toFile(path.join(out, file));
}
const wordCards = []; // page() only notes them; drawn together at the end
const cardOf = async (name, list) => shareCard(name, await Promise.all(spread(list.filter((m) => m?.picture?.src), 4).map((m) => picture(m.picture.src, 440))));
// Evenly spread over a brand's list, so the card shows its whole history.
const spread = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]));

// ---- Build volumes, all drawn at one scale so sizes can be compared by eye.
const C = Math.cos(Math.PI / 6);
const n1 = (v) => Math.round(v * 10) / 10;
function box(x, y, z, s, ox, oy, cls) {
  const P = (a, b, c) => [n1(ox + (a - b) * C * s), n1(oy + (a + b) * 0.5 * s - c * s)].join(' ');
  return `<g class="${cls}"><path d="M${P(0, 0, z)}L${P(x, 0, z)}L${P(x, y, z)}L${P(0, y, z)}Z" class="top"/><path d="M${P(0, y, z)}L${P(x, y, z)}L${P(x, y, 0)}L${P(0, y, 0)}Z" class="left"/><path d="M${P(x, 0, z)}L${P(x, y, z)}L${P(x, y, 0)}L${P(x, 0, 0)}Z" class="right"/></g>`;
}
function volume(v, s) {
  if (!v || typeof v !== 'object') return '';
  const { x, y, z } = v;
  const p = 1.5;
  const w = n1((x + y) * C * s + 2 * p); const h = n1((z + (x + y) / 2) * s + 2 * p);
  return `<svg class="vol" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Build volume ${x} by ${y} by ${z} mm">${box(x, y, z, s, y * C * s + p, z * s + p, 'v')}</svg>`;
}

// ---- Facts
function text(f) {
  if (!f) return '';
  if (f.values) return f.values.map((v) => esc(v.display ?? (typeof v.value === 'object' ? Object.values(v.value).join(' × ') : v.value))).join(' <i>or</i> ');
  if (f.display) return esc(f.display);
  if (f.value === undefined || f.value === null) return '';
  if (typeof f.value === 'object') return `${esc(Object.values(f.value).join(' × '))} ${esc(f.unit || '')}`.trim();
  return `${esc(f.value)}${f.unit ? ` ${esc(f.unit)}` : ''}`;
}
const yearOf = (f) => {
  if (!f) return null;
  const v = f.values ? f.values.map((x) => x.value) : [f.value];
  const y = v.map((x) => parseInt(String(x ?? '').slice(0, 4), 10)).filter((x) => x > 1980);
  return y.length ? y[0] : null;
};
const cite = (f, sources) => {
  const ids = [...new Set(f?.values ? f.values.flatMap((v) => v.sources || []) : f?.sources || [])];
  return ids.map((id) => {
    const i = sources.findIndex((s) => s.id === id);
    return i < 0 ? '' : `<a class="cite" href="#s${i + 1}" title="${esc(sources[i].title)}">${i + 1}</a>`;
  }).join('');
};
const MARK = { measured: 'measured on a real one', disputed: 'sources disagree' };
// `links`: the part pages that belong to a fact. One part: the value is the link. Several: short links under it.
function rows(group, labels, sources, links = {}) {
  noteSources = sources;
  let html = ''; const missing = [];
  for (const [k, l] of Object.entries(labels)) {
    const f = group?.[k];
    const parts = links[k] || [];
    if (!f && !parts.length) continue;
    let t = text(f);
    if (!t && !parts.length) { missing.push([l.label, f.note]); continue; }
    const link = (p, words) => `<a href="${BASE}parts/${p.key}/">${words}</a>`;
    const under = parts.length > 1 ? `<span class="partlinks">${parts.map((p) => link(p, esc(p.name))).join(', ')}</span>` : '';
    if (parts.length === 1) t = link(parts[0], t || esc(parts[0].name));
    html += `<div class="fact"><dt>${esc(l.label)}</dt><dd>${t}${MARK[f?.confidence] ? ` <span class="mark">${MARK[f.confidence]}</span>` : ''}${cite(f, sources)}${under}${f?.note ? `<small>${note(f.note)}</small>` : ''}</dd></div>`;
  }
  return { html, missing };
}
// Notes sometimes name a source by its id, as "(id)": show it as a citation instead.
let noteSources = [];
const note = (s) => inline(s.replace(/, sources? ([a-z0-9-]+)\)/g, ') ($1)')).replace(/\s*\((?:sources? )?([a-z0-9][a-z0-9-]*(?:, [a-z0-9-]+)*)\)/g, (all, ids) => {
  const list = ids.split(', ');
  return list.every((id) => noteSources.some((x) => x.id === id)) ? cite({ sources: list }, noteSources) : all;
});
const sourceList = (S) => (S.length ? `<section id="sources"><h2>Sources</h2><ol class="sources">${S.map((s, i) => `<li id="s${i + 1}">${s.url ? `<a href="${esc(s.url)}">${esc(s.title)}</a>` : esc(s.title)}${s.archived_url ? ` <a class="quiet" href="${esc(s.archived_url)}">archived copy</a>` : ''}${s.date ? ` <span class="quiet">${esc(s.date)}</span>` : ''}</li>`).join('')}</ol></section>` : '');

// The drivers a printer's "Stepper drivers" fact names. Only a full part number (or "StepStick") counts: no guesses
// from "silent drivers" or "Trinamic". A chip maker's entry is named by its id.
const DRIVER_NAMES = { 'drivers/pololu/a4983': /\bA4983\b/, 'drivers/pololu/a4988': /\bA4988\b(?!-class)/, 'drivers/pololu/drv8825': /\bDRV8825\b/, 'drivers/allegro/a4982': /\bA(4982|5984)\b/, 'drivers/trinamic/tmc2208': /\bTMC22(08|24|25)\b/, 'drivers/trinamic/tmc5160': /\bTMC(5160|2160)\b/, 'drivers/joem/stepstick': /\bstep ?sticks?\b/i };
const nameOf = (p) => DRIVER_NAMES[p.key] || (/^drivers\/(allegro|ti|trinamic)\/(a|drv|tmc)\d+$/.test(p.key) ? new RegExp(`\\b${p.key.split('/')[2]}\\b`, 'i') : null);
function driversOf(f, used) {
  const said = f ? [f, ...(f.values || [])].map((v) => v.display ?? (typeof v.value === 'string' ? v.value : '')).join(' ') : '';
  // "stepstick" as a bare value is the data's word for any plug-in socket, not a board somebody named.
  const words = said.replace(/^stepstick$/, '');
  const named = PARTS.filter((p) => p.kind === 'drivers' && nameOf(p)?.test(words));
  return [...new Set([...used, ...named])];
}

// ---- The same machine under another name
const machineLink = (r) => (r.machine ? `<a href="${BASE}${r.machine}/">${esc(r.name)}</a>` : esc(r.name));
function relatives(m, S) {
  const row = (label, body) => `<div class="fact"><dt>${label}</dt><dd>${body}</dd></div>`;
  const b = m.built_on;
  const up = b ? row(b.relation === 'rebrand' ? 'Same machine as' : 'Based on', machineLink(b) + cite(b, S) + (b.note ? `. ${esc(b.note)}` : '')) : '';
  const same = m.sold_as.filter((x) => x.relation === 'rebrand'), later = m.sold_as.filter((x) => x.relation !== 'rebrand');
  const used = PARTS.filter((p) => p.used_in.some((x) => x.machine === m.key));
  const inside = used.length ? row('Parts history', used.map((p) => partLink({ part: p.key, name: p.name })).join(', ')) : '';
  return up + inside + (same.length ? row('Also sold as', same.map(machineLink).join(', ')) : '') + (later.length ? row('Led to', later.map(machineLink).join(', ')) : '');
}

// ---- Page frame
const GUIDES = readIf('guides.json')?.guides || [];
const SOFTGUIDES = GUIDES.filter((g) => g.section !== 'community');
const SITE_HOME = 'https://printermuseum.xyz/';
const PARTS = readIf('parts.json')?.parts || [];
const PARTKIND = { boards: ['Boards', 'Control boards'], drivers: ['Drivers', 'Stepper drivers'], hotends: ['Hotends', 'Hotends'], extruders: ['Extruders', 'Extruders'], accessories: ['Accessories', 'Accessories'] };
const COVER = readIf('coverage.json') || { authors: [], items: [] };
const BUILDS = readIf('community.json')?.builds || [];
const AUTHOR = new Map(COVER.authors.map((a) => [a.id, a]));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = (d, year) => { const [y, m, n] = d.split('-').map(Number); return [n, m && MONTHS[m - 1].slice(0, 3), year && y].filter(Boolean).join(' '); };
const coverList = (list, year) => `<ul class="cover">${list.map((i) => `<li><time datetime="${esc(i.date)}">${day(i.date, year)}</time><span><a href="${esc(i.url)}">${esc(i.title)}</a><small>${esc(AUTHOR.get(i.author).name)}${i.kind === 'post' ? '' : `, ${i.kind}`}</small></span></li>`).join('')}</ul>`;
const NAV = [['', 'Timeline'], ...(COVER.items.length ? [['years/', 'Years']] : []), ['brands/', 'Brands'], ...(PARTS.length ? [['parts/', 'Parts']] : []), ['software/', 'Software'], ['compare/', 'Compare'], ['files/', 'Files'], ['help/', 'Help'], ['about/', 'About']];
const pages = [];
function page(url, { title, desc, body, image, card, md, cls = '' }) {
  if (!image && url && !url.endsWith('.html')) {
    const file = `img/share-${url.replace(/\/$/, '').replace(/\//g, '-')}.jpg`;
    wordCards.push([file, { title, text: desc, ...card }]);
    image = BASE + file;
  }
  const at = NAV.find(([u]) => u && url.startsWith(u))?.[0] ?? (url === '' ? '' : null);
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title ? `${title} | Printer Museum Archives` : 'Printer Museum Archives')}</title><meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title || 'Printer Museum Archives')}"><meta property="og:description" content="${esc(desc)}"><meta property="og:site_name" content="Printer Museum Archives"><meta property="og:type" content="website">${idx.site_url ? `${url.endsWith('.html') ? '' : `<meta property="og:url" content="${esc(new URL(BASE + url, idx.site_url).href)}">`}<meta property="og:image" content="${esc(new URL(image || `${BASE}share.jpg`, idx.site_url).href)}"><meta property="og:image:width" content="${SHARE.w}"><meta property="og:image:height" content="${SHARE.h}"><meta property="og:image:alt" content="${esc(image ? title : 'A row of desktop 3D printers, 2010 to 2020')}"><meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="color-scheme" content="light">${md ? `<link rel="alternate" type="text/markdown" href="${BASE}${url}index.md" title="This page as Markdown">` : ''}<link rel="describedby" type="text/plain" href="${BASE}llms.txt" title="For AI assistants"><link rel="icon" href="${BASE}icon.svg"><link rel="preload" href="${BASE}archivo.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${BASE}site.css"><script>document.documentElement.classList.add("js")</script><script src="${BASE}site.js" defer></script></head>
<body class="${cls}" data-base="${BASE}"${FEEDBACK ? ` data-feedback="${esc(FEEDBACK)}"` : ''}><a class="skip" href="#main">Skip to content</a>
<header class="bar"><a class="name" href="${BASE}">Printer Museum <span>Archives</span></a>
<nav aria-label="Main">${NAV.map(([u, l]) => `<a href="${BASE}${u}"${at === u ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
<form action="${BASE}search/" role="search"><input type="search" name="q" placeholder="Search" aria-label="Find a printer, brand or file"></form></header>
<main id="main">${body}${feedback(url)}</main>
<footer><p>Printer Museum Archives. Data under <a href="${REPO}/blob/main/LICENSE-DATA.md">CC BY-SA 4.0</a>; archived files keep their makers' licences.</p><p><a href="${REPO}">Source on GitHub</a> <a href="${REPO}/issues/new/choose">Add or correct something</a> <a href="${BASE}llms.txt">For AI</a> <a href="${BASE}api/v1/index.json">JSON API</a></p></footer></body></html>`;
  if (md) write(`${url}index.md`, md);
  const dir = path.join(out, url);
  if (url.endsWith('.html')) fs.writeFileSync(dir, html);
  else { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'index.html'), html); }
  pages.push(url);
}

// The box under a page. Without JavaScript, or when the box is down, the GitHub form does the same job.
const noteForm = (kind, label, hint, button) => `<form class="note" data-note="${kind}" hidden><label>${label}<textarea name="text" rows="3" maxlength="1000" required placeholder="${hint}"></textarea></label><label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label><p><button type="submit">${button}</button> <span class="quiet">No account needed. We keep your text, the page and the day. Leave out names and email addresses.</span></p></form>`;
function feedback(url) {
  const missing = ['', 'search/', '404.html'].includes(url);
  const vote = FEEDBACK && url !== '404.html' && url !== 'search/' ? `<div class="votes" hidden><span>Is this page useful?</span> <button type="button" data-vote="1" aria-pressed="false" aria-label="Yes, useful">\u{1F44D}</button> <button type="button" data-vote="-1" aria-pressed="false" aria-label="No, not useful">\u{1F44E}</button></div>${noteForm('wrong', "What is wrong or missing? You don't have to say.", '', 'Send')}` : '';
  const ask4 = missing ? `<div class="missing"><p>Missing a printer? <a href="${ask('2-request-machine.yml')}" data-request>Tell us which one</a></p>${FEEDBACK ? noteForm('request', 'Which printer is missing?', 'Maker and model, and a link if you have one', 'Send') : ''}</div>` : '';
  return vote || ask4 ? `<section class="feedback" aria-label="Your feedback">${ask4}${vote}<p class="said" role="status"></p></section>` : '';
}

// ---- The wall: printers on a floor line, a placard under each.
async function exhibit(m, by, first) {
  const p = await picture(m.picture?.src, 440);
  const v = m.build_volume?.value;
  return `<a class="exhibit" href="${BASE}${m.key}/" data-brand="${esc(m.brand)}" data-kind="${m.process?.startsWith('resin') ? 'resin' : 'filament'}" data-year="${m.year ?? 'Year not known'}">${first === undefined ? '' : `<span class="yr${first && !m.year ? ' none' : ''}">${first ? m.year ?? 'Year not known' : ''}</span>`}<span class="stand">${p ? `<img src="${p.url}" width="${p.w}" height="${p.h}" alt="${esc(m.picture.alt)}" loading="lazy">` : '<span class="nopic">No picture yet</span>'}</span><span class="placard"><b>${esc(by !== 'year' && VAGUE.test(m.name) ? m.full_name : m.name)}</b><span>${by === 'year' ? m.year ?? 'Year not known' : esc(m.brand_name)}</span></span>${v ? `<span class="scale">${volume(v, 0.1)}</span>` : ''}</a>`;
}
// Names that say nothing without the maker: "2", "4", "Original+".
const VAGUE = /^(\d+( \w+)?\+?|original\+?|\d(st|nd|rd|th) generation)$/i;
const wall = async (list, by) => `<div class="wall">${(await Promise.all(list.map((m) => exhibit(m, by)))).join('')}</div>`;

const machines = idx.machines.map((m) => ({ ...m, year: yearOf(m.released) }));
const byKey = new Map(machines.map((m) => [m.key, m]));
const place = new Map(idx.brands.flatMap((b) => read(`brands/${b.id}.json`).series.flatMap((s) => s.models)).filter((f) => f.machine).map((f, i) => [f.machine, i]));
const order = (a, b) => (a.year ?? 9999) - (b.year ?? 9999) || String(a.released?.value ?? '').localeCompare(String(b.released?.value ?? '')) || (place.get(a.key) ?? 0) - (place.get(b.key) ?? 0) || a.full_name.localeCompare(b.full_name);
machines.sort(order);
const years = [...new Set(machines.map((m) => m.year))];
const known = years.filter(Boolean);

async function home() {
  let body = `<section class="intro"><h1>${machines.length.toLocaleString('en-US')} printers, ${known[0]} to ${known.at(-1)}, as they were made.</h1><p>Specs with their sources, manuals, firmware and CAD, kept so these machines can be run, repaired and rebuilt.</p>
  <div class="filter needs-js"><div role="group" aria-label="Show one kind of printer">${[['', 'All printers'], ['filament', 'Filament'], ['resin', 'Resin']].map(([k, n]) => `<button type="button" data-kind-filter="${k}" aria-pressed="${!k}">${n}</button>`).join('')}</div><select id="brand" aria-label="Show one brand"><option value="">All brands</option>${idx.brands.filter((b) => machines.some((m) => m.brand === b.id)).map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></div></section>`;
  body += `<section class="wall time" aria-label="Printers by year">${(await Promise.all(machines.map((m, i) => exhibit(m, 'brand', m.year !== machines[i - 1]?.year)))).join('')}</section>`;
  body += `<p class="key">${volume({ x: 200, y: 200, z: 200 }, 0.1)}<span>The box beside each name is what it can print, all drawn to one scale. This one is 200 mm on each side.</span></p>`;
  page('', { title: '', desc: `${machines.length} desktop 3D printers as they were made: sourced specs, manuals, firmware and CAD.`, body, cls: 'home' });
}

// A box that narrows the list on this page: which items, and which sections go away when they are empty.
const finder = (items, sections, label) => `<input type="search" data-find="${esc(items)}" data-in="${esc(sections)}" placeholder="${label}" aria-label="${label}">`;
async function brands() {
  const cards = []; const letters = []; const plain = []; let last = '';
  const letterOf = (n) => (/^[a-z]/i.test(n) ? n[0].toUpperCase() : '0-9');
  for (const b of [...idx.brands].sort((x, y) => (letterOf(x.name) === '0-9' ? 0 : 1) - (letterOf(y.name) === '0-9' ? 0 : 1) || x.name.localeCompare(y.name, 'en', { sensitivity: 'base' }))) {
    const list = machines.filter((m) => m.brand === b.id);
    const y = list.map((m) => m.year).filter(Boolean);
    const about = `${plural(b.machine_count, 'printer')}${y.length ? `, ${Math.min(...y) === Math.max(...y) ? y[0] : `${Math.min(...y)} to ${Math.max(...y)}`}` : ''}`;
    const face = list.filter((m) => m.picture); const m = face[Math.floor(face.length / 2)];
    const p = m && await picture(m.picture.src, 440);
    if (!p) { plain.push(`<li data-brandcard="${esc(b.name)}"><a href="${BASE}${b.id}/">${esc(b.name)}</a> <span class="quiet">${about}</span></li>`); continue; }
    const letter = letterOf(b.name);
    cards.push(`<a class="exhibit" data-brandcard="${esc(b.name)}" href="${BASE}${b.id}/"${letter === last ? '' : ` id="letter-${letter}"`}><span class="stand"><img src="${p.url}" width="${p.w}" height="${p.h}" alt="" loading="lazy"></span><span class="placard"><b>${esc(b.name)}</b><span>${about}</span></span></a>`);
    if (letter !== last) letters.push(letter); last = letter;
  }
  const body = `<section class="intro small"><h1>${idx.brands.length} brands</h1></section><div class="filter needs-js">${finder('[data-brandcard]', 'main>section', 'Find a brand')}</div><nav class="jump letters" aria-label="Letters">${letters.map((l) => `<a href="#letter-${l}">${l}</a>`).join('')}</nav><section><div class="wall brandwall">${cards.join('')}</div></section>${plain.length ? `<section><h2>No picture yet</h2><ul class="more">${plain.join('')}</ul></section>` : ''}${BUILDS.length ? `<section class="prose"><h2>Not from a brand</h2><p>Printers that people designed and built themselves are under <a href="${BASE}community/">Community builds</a>.</p></section>` : ''}`;
  page('brands/', { image: await cardOf('brands', idx.brands.toSorted((a, b) => b.machine_count - a.machine_count).slice(0, 4).map((b) => machines.find((m) => m.brand === b.id && m.picture?.src))), title: 'Brands', desc: 'The makers in the archive.', body });
}

async function brand(id) {
  const b = read(`brands/${id}.json`);
  const L = { founded: { label: 'Founded' }, closed: { label: 'Closed' }, country: { label: 'Country' }, city: { label: 'City' }, founders: { label: 'Founders' }, successor: { label: 'Successor' } };
  const r = rows(b, L, b.sources);
  const groups = [];
  const series = b.series.length ? b.series : [{ name: '', group: '', models: b.family }];
  for (const s of series) {
    let g = groups.find((x) => x.name === s.group);
    if (!g) groups.push((g = { name: s.group, series: [] }));
    g.series.push(s);
  }
  let body = `<header class="head"><h1>${esc(b.name)}</h1><p class="lead">${esc(b.summary)}</p></header>`;
  for (const g of groups) {
    body += `<section class="family">${g.name ? `<h2>${esc(g.name)}</h2>` : ''}`;
    for (const s of g.series) {
      const have = s.models.filter((x) => x.machine && byKey.has(x.machine)).map((x) => byKey.get(x.machine));
      const want = s.models.filter((x) => !x.machine);
      body += `${s.name && s.name !== g.name ? `<h3>${esc(s.name)}</h3>` : ''}${s.summary ? `<p>${esc(s.summary)}</p>` : ''}${have.length ? await wall(have, 'year') : ''}${want.length ? `<p class="wanted"><b>No page yet:</b> ${want.map((x) => `${esc(x.name)}${x.year ? ` (${x.year})` : ''}`).join(', ')}. <a href="${ask('2-request-machine.yml', { title: `[request] ${b.name} `, brand: b.name })}">Request one</a></p>` : ''}`;
    }
    body += '</section>';
  }
  if (r.html || b.story) body += `<section class="prose"><h2>About ${esc(b.name)}</h2>${r.html ? `<dl class="facts wide">${r.html}</dl>` : ''}${b.story ? paras(b.story) : ''}</section>`;
  if (b.mirror?.note && b.mirror.status === 'complete') body += `<section class="prose"><h2>Complete file archive</h2><p>${esc(b.mirror.note)}${/^https?:/.test(b.mirror.manifest || '') ? ` <a href="${esc(b.mirror.manifest)}">Browse the files</a>.` : ''}</p></section>`;
  const links = [...b.links, ...(b.community_repos || [])];
  if (links.length) body += `<section class="prose"><h2>Links</h2><ul>${links.map((l) => `<li><a href="${esc(l.alive === false && l.archived_url ? l.archived_url : l.url)}">${esc(l.title)}</a>${l.alive === false && l.archived_url ? ' (saved copy)' : ''}</li>`).join('')}</ul></section>`;
  const own = machines.filter((m) => m.brand === id);
  const image = await cardOf(id, own);
  page(`${id}/`, { title: b.name, desc: b.summary, image, card: { over: own.length ? plural(own.length, 'printer') : '' }, body: body + sourceList(b.sources), md: brandMd(b, { site: SITE, repo: REPO, byKey }) });
}

const KIND = { factory: 'Original CAD, untouched', constrained: 'Original CAD with moving joints', complete: 'Complete stock model', modelled: 'Modelled from measurements' };
const MODELABOUT = { factory: "The maker's own CAD as published. Nothing moves.", constrained: "The maker's CAD with joints added: drag an axis and it moves.", complete: 'Every part in place, and the axes move.', modelled: 'Modelled from measurements.' };
// STEP holds shapes, not joints: a model that only adds joints has nothing to give in STEP when the maker's CAD is there too
const stepOf = (x, all) => x.exports?.step && !(x.kind === 'constrained' && all.some((v) => v !== x && v.exports?.step)) && x.exports.step;
const FWSTATE = { active: 'Still developed', ended: 'No longer developed', unknown: 'Unknown' };
const FILEKIND = { docs: 'Guides and data sheets', image: 'System images', hardware: 'Hardware', source: 'Firmware source', profile: 'Slicer profiles', drawing: 'Drawings', firmware: 'Firmware', cad: 'CAD', manual: 'Manuals', 'parts-list': 'Parts lists', schematic: 'Electronics', software: 'Software', config: 'Settings' };
const cadNote = (official, checked) => { const w = cadWords(official, checked); return w[0].toUpperCase() + w.slice(1); };
// A copy we keep in another of our repositories comes before the maker's address, which may be gone.
const ourCopy = (f) => (f.status === 'archived' && (f.storage || []).find((s) => s.type === 'git-mirror')?.url) || null;
const fileUrl = (f) => (f.download ? apiUrl(f.download) : f.download_url || ourCopy(f) || f.origin_url);
const original = (f) => (f.origin_url && fileUrl(f) === ourCopy(f) && f.origin_url !== ourCopy(f) ? f.origin_url : null);
async function machine(key) {
  const m = read(`machines/${key}.json`);
  const S = m.sources;
  const clean = m.photos.filter((p) => p.stock && p.background === 'plain');
  const stock = clean.length ? clean : m.photos.filter((p) => p.stock);
  const src = (p) => p.src || `assets/brands/${key}/photos/${p.file}`;
  const shots = [];
  for (const p of stock) if (fs.existsSync(path.join(api, src(p)))) shots.push([p, await picture(src(p), 1100)]);
  if (!shots.length && m.picture && fs.existsSync(path.join(api, m.picture.src))) shots.push([m.picture, await picture(m.picture.src, 1100)]);
  const main = shots.find(([p]) => src(p) === m.picture?.src) || shots[0];
  const v = m.build_volume?.value;
  const chips = [m.flags.maker_closed, m.flags.cloud_dead ? 'Cloud service is offline' : '', OPENHW[m.flags.open_hardware] || ''].filter((x) => typeof x === 'string' && x);
  const id = rows({ released: m.released, discontinued: m.discontinued, price: m.price }, F.identity, S);
  const { build_volume: bv, ...specs } = m.specs || {};
  const made = PARTS.filter((p) => p.used_in.some((x) => x.machine === key));
  const ofKind = (k) => made.filter((p) => p.kind === k);
  const sp = rows(v && !bv?.note && bv?.confidence === 'sourced' ? specs : m.specs, F.specs, S, { hotend: ofKind('hotends'), extruder: ofKind('extruders') });
  const fw = Object.fromEntries(['mainboard', 'display'].filter((k) => m.firmware?.[k]).map((k) => { const { name, version, ...rest } = m.firmware[k]; return [k, { ...rest, value: [name, version].filter(Boolean).join(' ') }]; }));
  const el = rows(m.electronics, F.electronics, S, { mainboard: ofKind('boards'), drivers: driversOf(m.electronics?.drivers, ofKind('drivers')) }), soft = rows(fw, { mainboard: { label: 'Firmware' }, display: { label: 'Screen firmware' } }, S);
  el.html += soft.html; el.missing.push(...soft.missing);
  const shape = `${m.kinematics === 'other' ? '' : `<div class="fact"><dt>Motion</dt><dd>${esc(F.kinematics[m.kinematics] || m.kinematics)}</dd></div>`}${m.frame ? `<div class="fact"><dt>Frame</dt><dd>${esc(m.frame)}</dd></div>` : ''}${relatives(m, S)}`;
  let body = `<header class="hero${main ? '' : ' bare'}">${main ? `<div class="plinth"><img src="${main[1].url}" width="${main[1].w}" height="${main[1].h}" alt="${esc(main[0].alt || main[0].caption)}"></div>` : ''}
  <div class="label"><p class="crumb"><a href="${BASE}${m.brand}/">${esc(m.brand_name)}</a></p><h1>${esc(m.name)}</h1><p class="lead">${esc(m.tagline || '')}</p><dl class="facts">${id.html}</dl>${v ? `<div class="size">${volume(v, 0.15)}<p><b>${text(m.build_volume)}</b>${cite(m.build_volume, S)}<br>Build volume</p></div>` : ''}${chips.length ? `<ul class="chips">${chips.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}${main ? '' : `<p class="nopic">No picture yet. <a href="${ask('6-add-photo.yml', { title: `[photo] ${m.full_name}`, machine: key })}">Have one?</a></p>`}</div></header>`;
  const top = body; body = `<section class="prose">${paras(m.summary)}</section>${m.safety.length ? `<section class="safety"><h2>Safety</h2><ul>${m.safety.map((x) => `<li>${inline(x.text)}${cite(x, S)}</li>`).join('')}</ul></section>` : ''}`; const start = body.length;
  const vs = m.model.versions || [];
  const views = m.model.viewers || [];
  // The moving models get the full width of the page, above the columns: their controls need the room. A recorded print comes first.
  const simOf = (u) => new URL(u).searchParams.get('sim'), liveName = (u) => simOf(u) || new URL(u).searchParams.get('model');
  const guides = m.model.guides || [];
  const guideCards = guides.map((g) => {
    const pic = `live/guide-${g.name}.jpg`;
    return `<a class="guidecard" href="${esc(g.url)}">${fs.existsSync(path.join(here, 'static', pic)) ? `<img src="${BASE}${pic}" width="480" height="480" alt="" loading="lazy">` : ''}<span class="btn">Build ${g.version ? `the ${esc(g.version)}` : 'it'} step by step (${g.steps} steps)</span></a>`;
  }).join('');
  const live = views.length || guides.length ? `<section class="live"><h2>See it move</h2>${vs.length || !m.model.note ? '' : `<p>${esc(m.model.note)}</p>`}<div class="lives">${[...views].sort((a, b) => !!simOf(b.url) - !!simOf(a.url)).map((x) => {
    const pic = `live/${liveName(x.url)}.jpg`;
    return viewer('frame', [x.url], `${x.title} (${x.size_mb} MB)`, `${m.full_name}: ${x.title}`, { picture: fs.existsSync(path.join(here, 'static', pic)) ? `${BASE}${pic}` : null, links: [{ url: x.url, name: x.title }] });
  }).join('')}${guideCards}</div><p class="quiet">${[...new Set(views.map((x) => `CAD: ${esc(x.credit)}.${x.note ? ` ${esc(x.note)}` : ''}`))].join('<br>')}</p></section>` : '';
  if (vs.length) {
    body += `<section><h2>3D model</h2>${m.model.note ? `<p>${esc(m.model.note)}</p>` : ''}<div class="models">`;
    // The same parts in the same pose give the same picture: show each picture once per page.
    const hash = (s) => crypto.createHash('sha256').update(fs.readFileSync(path.join(api, s))).digest('hex');
    const seen = new Set(main ? [hash(src(main[0]))] : []);
    // Where the page has a moving model above, SolidCraft opens in its own tab only: it is a 100 MB program, and the moving model is ready in seconds
    for (const x of vs) {
      const has = x.preview && fs.existsSync(path.join(api, x.preview));
      const pv = has && !seen.has(hash(x.preview)) ? await picture(x.preview, 700) : null;
      if (has) seen.add(hash(x.preview));
      const light = x.light && !views.length; // its button carries the picture
      body += `<article>${pv && !light ? `<img src="${pv.url}" width="${pv.w}" height="${pv.h}" loading="lazy" alt="${esc(`${m.full_name}, ${x.name}`)}">` : ''}<h3>${esc(x.name)}</h3><p>${esc(x.summary)}</p><p class="acts">${x.open_url ? `<a class="btn" href="${esc(x.open_url)}">Open in SolidCraft</a>` : ''}<a href="${apiUrl(x.download)}">Download .sc</a>${stepOf(x, vs) ? `<a href="${apiUrl(x.exports.step)}"${save(apiUrl(x.exports.step))}>Download STEP</a>` : ''}${badge(x.badge)}</p>${x.opens_in ? `<p class="quiet">SolidCraft takes ${esc(x.opens_in)} to open this model.${views.length || x.light ? ' The 3D view on this page is ready in seconds.' : ''}</p>` : ''}${light ? viewer('model', [apiUrl(x.light)], `Load the 3D view (${(x.light_size / 1e6).toFixed(1)} MB)`, `3D view of ${m.full_name}, ${x.name}`, { picture: pv?.url, from: '35deg 70deg auto' }) : x.embed_url && !views.length ? viewer('frame', [x.embed_url], 'Open the 3D model here (about 100 MB the first time)', `${m.full_name}: ${x.name} in SolidCraft`) : ''}${x.assumed?.length || x.note ? `<details><summary>What we assumed</summary>${x.assumed?.length ? `<ul>${x.assumed.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}${x.note ? `<p>${esc(x.note)}</p>` : ''}</details>` : ''}<p class="quiet">${esc(x.official || x.kind === 'modelled' ? KIND[x.kind] : KIND[x.kind].replace('Original CAD', 'CAD'))}${x.official ? '' : `. ${esc(cadNote(false, x.checked))}`}. ${esc(x.licence || '')}${x.credit ? `, ${esc(x.credit)}` : ''}</p></article>`;
    }
    body += '</div></section>';
  }
  if (m.files.length || vs.length) {
    const kinds = [...new Set(m.files.map((f) => f.kind))];
    const thumbs = new Map(); for (const x of vs) if (x.preview && fs.existsSync(path.join(api, x.preview))) thumbs.set(x, (await picture(x.preview, 320)).url);
    // One row for each model, with a button for each format
    const models = vs.map((x) => fileRow({ name: x.name, about: MODELABOUT[x.kind] || '', small: [x.licence], mark: x.badge, kind: 'cad', thumb: thumbs.get(x), gets: [
      [apiUrl(x.download), 'SolidCraft', x.size], ...(stepOf(x, vs) ? [[apiUrl(x.exports.step), 'STEP', x.step_size]] : []),
    ] })).join('');
    const listed = m.files.filter((f) => fileUrl(f));
    body += `<section><h2>Files</h2>${badgeKey([...listed, ...m.files, ...vs].map((f) => f.badge))}${models ? `<h3>3D models</h3><ul class="files">${models}</ul>` : ''}${kinds.map((k) => `<h3>${esc(FILEKIND[k] || k[0].toUpperCase() + k.slice(1).replace(/-/g, ' '))}</h3><ul class="files">${m.files.filter((f) => f.kind === k).map((f) => fileRow({ url: fileUrl(f), orig: original(f), name: f.name, kind: f.kind, thumb: f.thumbnail && apiUrl(f.thumbnail), about: f.description, small: [f.size ? kb(f.size) : '', /^(not|none) stated$/i.test(f.licence) ? 'licence not stated' : /^not confirmed/i.test(f.licence) ? 'licence not confirmed' : f.licence, f.status === 'archived' ? '' : (f.sha256 ? 'copy kept, not published here' : 'not archived yet'), f.cad_origin === 'unofficial' ? cadWords(false, f.cad_check) : ''], mark: f.badge, sum: f.sha256 })).join('')}</ul>`).join('')}</section>`;
  }
  body += otherFirmware(m, S);
  const how = GUIDES.filter((g) => g.printers.includes(m.key));
  if (how.length) body += `<section><h2>Guides</h2>${guideList(how, 'link')}</section>`;
  if (m.workflow.length) body += `<section class="prose"><h2>Running it today</h2><ol>${m.workflow.map((s) => `<li><b>${esc(s.step)}</b>${s.alive ? '' : ' <span class="mark">offline now</span>'}: ${esc(s.text)}</li>`).join('')}</ol>${m.workflow_note ? `<p>${esc(m.workflow_note)}</p>` : ''}</section>`;
  if (m.variants.length) body += `<section class="prose"><h2>${read(`brands/${m.brand}.json`).kind === 'open-design' ? 'Versions' : 'Versions sold'}</h2><dl class="facts wide">${m.variants.map((x) => `<div class="fact"><dt>${esc(x.name)}</dt><dd>${esc(x.differences)}${cite(x, S)}</dd></div>`).join('')}</dl></section>`;
  if (m.mods.length || m.mod_links?.length || m.general_mods?.length) body += `<section id="mods"><h2>Changes people made</h2><p>Everything above is stock. These are not. <a href="${REPO}/issues/new?template=7-add-mod.yml">Add a mod</a>${MODS.general?.length ? ` or see <a href="${BASE}mods/">mods for many printers</a>` : ''}</p>${m.mods.length ? `<dl class="facts wide">${m.mods.map((x) => `<div class="fact" id="mod-${x.id}"><dt>${esc(x.name || x.title)}</dt><dd>${esc(x.summary || x.description || '')}${modFoot(x)}${x.based_on ? `<small class="modfoot">Based on ${modFrom(x, m)}</small>` : ''}</dd></div>`).join('')}</dl>` : ''}${modLinks(m)}</section>`;
  const from = buildsFrom(key);
  if (from.length) body += `<section><h2>Community builds from this design</h2>${buildList(from)}</section>`;
  const press = COVER.items.filter((i) => i.machines.includes(m.key));
  if (press.length) body += `<section><h2>Reviews and reports</h2>${coverList(press.slice(0, 8), true)}${press.length > 8 ? `<details><summary>${press.length - 8} more</summary>${coverList(press.slice(8), true)}</details>` : ''}</section>`;
  if (shots.length > 1) body += `<section><h2>Pictures</h2><div class="shots">${shots.filter((x) => x !== main).map(([p, i]) => `<figure><img src="${i.url}" width="${i.w}" height="${i.h}" loading="lazy" alt="${esc(p.alt || p.caption)}"><figcaption>${esc(p.caption)}${p.licence ? `. ${esc(p.credit || 'Unknown')}, ${p.licence_url ? `<a href="${esc(p.licence_url)}">${esc(p.licence)}</a>` : esc(p.licence)}` : ''}</figcaption></figure>`).join('')}</div></section>`;
  noteSources = S;
  if (m.flags.open_hardware_note) body += `<section class="prose"><h2>${OPENHW[m.flags.open_hardware] || (m.flags.open_hardware === 'none' ? 'Closed hardware' : 'Design files')}</h2><p>${note(m.flags.open_hardware_note)}</p></section>`;
  const thin = body.length - start < 1500 && shots.length < 2; // too little for a column of its own
  body = `${top}${live}<div class="columns${thin ? ' thin' : ''}"><div class="main">${body}`;
  noteSources = S;
  const gaps = [...id.missing, ...sp.missing, ...el.missing];
  body += `</div><aside class="sheet"><h2>${read(`brands/${m.brand}.json`).kind === 'open-design' ? 'As designed' : 'As sold'}</h2><dl class="facts">${sp.html}${shape}</dl>${el.html || m.electronics_note ? `<h2>Electronics</h2>${el.html ? `<dl class="facts">${el.html}</dl>` : ''}${m.electronics_note ? `<p class="quiet">${note(m.electronics_note)}</p>` : ''}` : ''}${gaps.length ? `<details class="gaps"><summary>${plural(gaps.length, 'fact')} we couldn't confirm</summary><ul>${gaps.map(([l, n]) => `<li><b>${esc(l)}</b>${n ? `: ${note(n)}` : ''}</li>`).join('')}</ul><p><a href="${ask('1-fix-fact.yml', { title: `[fix] ${m.full_name}: `, page: `${SITE}/${key}/` })}">Know one? Tell us, with a source.</a></p></details>` : ''}</aside></div>`;
  if (main?.[0].note) body += `<p class="quiet">${esc(main[0].note)}</p>`;
  if (main?.[0].licence) body += `<p class="quiet">Main picture: ${main[0].caption === 'CAD model' ? 'CAD model, ' : ''}${esc(main[0].credit || 'unknown')}, ${esc(main[0].licence)}</p>`;
  const same = machines.filter((x) => x.brand === m.brand); const i = same.findIndex((x) => x.key === key);
  body += sourceList(S) + `<nav class="pager" aria-label="Same brand">${i > 0 ? `<a rel="prev" href="${BASE}${same[i - 1].key}/">${esc(same[i - 1].name)}</a>` : '<span></span>'}${i < same.length - 1 ? `<a rel="next" href="${BASE}${same[i + 1].key}/">${esc(same[i + 1].name)}</a>` : ''}</nav>${helpRow(m)}`;
  page(`${key}/`, { title: m.full_name, desc: m.tagline || m.summary, body, image: main && await shareCard(key, [main[1]]), card: { over: [byKey.get(key).brand_name, byKey.get(key).year].filter(Boolean).join(', '), title: m.name }, md: machineMd(m, { F, site: SITE, repo: REPO, fileUrl, abs: (p) => (/^https?:/.test(p) ? p : p.startsWith(BASE) ? `${SITE}/${p.slice(BASE.length)}` : `${SITE}/api/v1/${p}`), parts: PARTS.filter((p) => p.used_in.some((x) => x.machine === key)), press, builds: from }) });
}

// Community firmware next to each other, then what to check before changing it.
function otherFirmware(m, S) {
  const list = m.firmware?.alternatives || [], before = m.firmware?.before_flashing || [];
  if (!list.length && !before.length) return '';
  const row = (label, f) => (list.some((x) => x[f]) ? `<tr><th scope="row">${label}</th>${list.map((x) => `<td>${x[f] ? esc(x[f]) : 'Not found'}</td>`).join('')}</tr>` : '');
  return `<section id="other-firmware"><h2>${list.length ? 'Other firmware for it' : 'Changing the firmware'}</h2>${list.length ? `<p>Not stock. Made by other people for this printer.</p><div class="scroll"><table class="versus"><thead><tr><td></td>${list.map((x) => `<th scope="col">${esc(x.name)}${cite(x, S)}</th>`).join('')}</tr></thead><tbody>${row('Made by', 'by')}<tr><th scope="row">State</th>${list.map((x) => `<td>${FWSTATE[x.state]}</td>`).join('')}</tr>${row('Last release', 'last_release')}${row('Heater protection', 'heater_protection')}${row('Adds', 'adds')}${row('Based on', 'based_on')}${row('Files', 'files')}${row('Licence', 'licence')}<tr><th scope="row">Links</th>${list.map((x) => `<td>${(x.links || []).map((l) => `<a href="${esc(l.url)}">${esc(l.title)}</a>`).join('<br>')}</td>`).join('')}</tr></tbody></table></div>` : ''}${m.firmware.alternatives_note ? `<p>${esc(m.firmware.alternatives_note)}</p>` : ''}${before.length ? `<div class="safety"><h3>Before you flash</h3><ul>${before.map((x) => `<li>${inline(x.text)}${cite(x, S)}</li>`).join('')}</ul></div>` : ''}</section>`;
}

// Under every printer: what a visitor can do about the page, with the forms already filled in.
function helpRow(m) {
  const f = (template, tag, label) => `<a href="${ask(template, { title: `[${tag}] ${m.full_name}${tag === 'photo' ? '' : ': '}`, [tag === 'fix' ? 'page' : 'machine']: tag === 'fix' ? `${SITE}/${m.key}/` : m.key })}">${label}</a>`;
  return `<section class="act"><h2>Know this printer?</h2><p>${f('1-fix-fact.yml', 'fix', 'Something is wrong')} ${f('4-add-files.yml', 'files', 'Add a file or manual')} ${f('5-add-cad.yml', 'cad', 'Add CAD')} ${f('6-add-photo.yml', 'photo', 'Add a photo')}${m.edit_url ? ` <a href="${esc(m.edit_url)}">Edit the data</a>` : ''}</p><p>Or ask your AI assistant about it:</p>${prompt(`Read ${SITE}/${m.key}/index.md and help me with my ${m.full_name}.`)}</section>`;
}
const prompt = (text) => `<div class="prompt"><code>${esc(text)}</code><button type="button" data-copy="${esc(text)}">Copy</button></div>`;

async function compare() {
  const row = (m) => { const all = m.build_volume?.value; const v = all && [all.x, all.y, all.z].every(Number.isFinite) ? all : null; const l = v ? (v.x * v.y * v.z) / 1e6 : null; const price = read(`machines/${m.key}.json`).price;
    return `<tr data-key="${m.key}"><th scope="row"><a href="${BASE}${m.key}/">${esc(m.full_name)}</a></th><td data-v="${m.year ?? ''}">${m.year ?? ''}</td><td data-v="${price?.value ?? ''}">${typeof price?.value === 'number' ? `$${price.value.toLocaleString('en')}` : ''}</td><td data-v="${l ?? ''}">${v ? `${[v.x, v.y, v.z].map(Math.round).join(' × ')}` : ''}</td><td data-v="${l ?? ''}">${l ? l.toFixed(1) : ''}</td><td class="g">${v ? volume(v, 0.06) : ''}</td><td>${esc(F.kinematics[m.kinematics] || '')}</td></tr>`; };
  page('compare/', { image: await cardOf('compare', machines), title: 'Compare', desc: 'Every printer in one table: year, price, build volume and motion.', body: `<h1>Compare</h1><p>Tick the printers you want side by side, or choose a column heading to sort. Blank means we have no source for it yet.</p><div class="filter needs-js">${finder(".compare tbody tr", "", "Find a printer")}<button type="button" id="ticked" aria-pressed="false" disabled>Show only the ticked ones</button></div><div class="scroll"><table class="compare"><thead><tr>${['Printer', 'Year', 'Price', 'Build volume, mm', 'Litres', 'To scale', 'Motion'].map((h, i) => `<th scope="col">${i === 5 ? h : `<button type="button" data-sort="${i}">${h}</button>`}</th>`).join('')}</tr></thead><tbody>${machines.map(row).join('')}</tbody></table></div>` });
}
async function files() {
  const { files: all, collections = [] } = read('files.json');
  const by = new Map(); for (const f of all) { if (!by.has(f.machine)) by.set(f.machine, []); by.get(f.machine).push(f); }
  const big = idx.brands.map((b) => read(`brands/${b.id}.json`)).filter((b) => /^https?:/.test(b.mirror?.manifest || ''));
  page('files/', { image: await cardOf('files', machines.filter((m) => m.picture?.src && by.has(m.key)).sort((a, b) => by.get(b.key).length - by.get(a.key).length).filter((m, i, l) => l.findIndex((x) => x.brand === m.brand) === i).slice(0, 4)), title: 'Files', desc: 'Firmware, CAD and manuals in the archive.', body: `<h1>Files</h1><div class="filter needs-js">${finder(".pf", "main>section", "Find a printer or file")}</div><nav class="jump" aria-label="On this page"><a href="#by-printer">By printer</a>${big.length + collections.length ? '<a href="#collections">Complete collections</a>' : ''}</nav>${badgeKey(all.map((f) => f.badge))}${big.length + collections.length ? `<section class="wide" id="collections"><h2>Complete collections</h2>${big.map((b) => `<p class="pf"><a href="${esc(b.mirror.manifest)}"><b>${esc(b.name)}</b></a>: ${esc(b.mirror.note)}</p>`).join('')}${collections.map((c) => `<p class="pf"><a href="${esc(c.url)}"><b>${esc(c.name)}</b></a>: ${esc(c.note)}</p>`).join('')}<p>Website copies are ours, not the shops'. Text and pictures belong to each shop; buy there.</p></section>` : ''}<section id="by-printer"><h2>By printer</h2>${[...by].sort((a, b) => order(byKey.get(a[0]), byKey.get(b[0]))).map(([k, fs_]) => `<div class="pf"><h3><a href="${BASE}${k}/">${esc(byKey.get(k)?.full_name || k)}</a></h3><ul class="files">${fs_.map((f) => fileRow({ url: fileUrl(f), orig: original(f), name: f.name, kind: f.kind, thumb: f.thumbnail && apiUrl(f.thumbnail), about: f.description, small: [f.size ? kb(f.size) : '', f.licence], mark: f.badge })).join('')}</ul></div>`).join('')}</section>` });
}
// A guide about printers themselves sits with the community builds, the rest under Software.
const guideUrl = (g) => `${g.section === 'community' ? 'community' : 'software'}/guides/${g.id}/`;
const guideList = (list, name = 'title') => `<ul class="guides">${list.map((g) => `<li><a href="${BASE}${guideUrl(g)}"><b>${esc(g[name])}</b></a><span>${esc(g.summary)}</span></li>`).join('')}</ul>`;
// In a guide with `pictures: true`, each list item that starts with a link to a printer or a build gets its picture:
// the catalogue shot, else any photo of the machine as sold. An item without one stays a plain bullet.
async function withPictures(html) {
  const parts = html.split(/(<li><a href="[^"]+")/);
  for (let i = 1; i < parts.length; i += 2) {
    const at = parts[i].match(/href="(.*)\/"/)?.[1].replace(SITE_HOME, '');
    if (at === undefined || at === parts[i].match(/href="(.*)\/"/)?.[1]) continue;
    const build = at.startsWith('community/') && BUILDS.find((b) => b.id === at.slice(10));
    const m = byKey.get(at);
    if (!build && !m) continue;
    const any = (build || read(`machines/${at}.json`)).photos.find((x) => x.stock);
    const p = await picture((build ? plainShot(build)?.src : m.picture?.src) || (any && (any.src || `assets/brands/${at}/photos/${any.file}`)), 220);
    if (!p) continue;
    parts[i] = parts[i].replace('<li>', `<li class="pic"><img src="${p.url}" width="${p.w}" height="${p.h}" alt="" loading="lazy"><div>`);
    parts[i + 1] = parts[i + 1].replace('</li>', '</div></li>');
  }
  return parts.join('');
}
async function guides() {
  for (const g of GUIDES) {
    const on = g.printers.map((k) => byKey.get(k)).filter(Boolean);
    const heads = [...g.text.matchAll(/^## (.+)$/gm)].map((x) => x[1]);
    const html = markdown(g.text);
    const text = (g.pictures ? await withPictures(html) : html).replaceAll(`href="${SITE_HOME}`, `href="${BASE}`);
    page(guideUrl(g), { card: { over: 'Guide' }, title: g.title, desc: g.summary, md: `# ${g.title}\n\n${g.text}\n`, body: `<article class="prose guide"><p class="crumb">${g.section === 'community' ? `<a href="${BASE}community/">Community builds</a>` : `<a href="${BASE}software/">Software</a>`}</p><h1>${esc(g.title)}</h1><p class="lead">${esc(g.summary)}</p><nav class="jump" aria-label="On this page">${heads.map((x) => `<a href="#${anchor(x)}">${esc(x)}</a>`).join('')}</nav>${text}${on.length ? `<h2>Printers this is for</h2><p>${on.map((m) => `<a href="${BASE}${m.key}/">${esc(m.full_name)}</a>`).join(', ')}</p>` : ''}</article>` });
  }
}
const SLICERS = readIf('slicers.json')?.programs || [];
function slicers() {
  if (!SLICERS.length) return;
  const at = new Map(SLICERS.map((p) => [p.id, p]));
  const yr = (x) => x?.value.slice(0, 4);
  const when = (p) => { const a = yr(p.first_release), b = yr(p.last_release); return a && b ? (a === b ? a : p.state === 'active' ? `${a} to today` : `${a} to ${b}`) : a ? `from ${a}` : b ? `last release ${b}` : ''; };
  const STATE = { active: 'still developed', dormant: 'no longer developed', ended: 'ended' };
  const OPEN = { yes: 'open source', partial: 'partly open source', no: 'closed' };
  const KINDS = [['slicer', 'Slicers'], ['host', 'Programs that run the printer'], ['resin-slicer', 'For resin printers']];
  const sort = (l) => [...l].sort((a, b) => (yr(a.first_release) || '9999').localeCompare(yr(b.first_release) || '9999') || a.name.localeCompare(b.name));
  const kids = (id) => sort(SLICERS.filter((p) => p.based_on === id));
  const branch = (p) => `<li><a href="#${p.id}">${esc(p.name)}</a>${yr(p.first_release) ? ` <small>${yr(p.first_release)}</small>` : ''}${kids(p.id).length ? `<ul>${kids(p.id).map(branch).join('')}</ul>` : ''}</li>`;
  const roots = sort(SLICERS.filter((p) => !p.based_on && kids(p.id).length));
  const brandName = new Map(idx.brands.map((b) => [b.id, b.name]));
  const one = (p) => {
    const c = (id) => { const i = p.sources.findIndex((s) => s.id === id); return i < 0 ? '' : ` <a class="cite" href="${esc(p.sources[i].url)}" title="${esc(p.sources[i].title)}">${i + 1}</a>`; };
    const rel = (l, x) => (x ? `<div class="fact"><dt>${l}</dt><dd>${esc(x.value)}${x.version ? `, ${esc(x.version)}` : ''}${c(x.source)}</dd></div>` : '');
    return `<article class="program" id="${p.id}"><h3>${esc(p.name)}</h3><p class="quiet">${[p.maker, when(p), OPEN[p.open], STATE[p.state]].filter(Boolean).map(esc).join(', ')}</p><p>${esc(p.summary)}</p><dl class="facts">${p.based_on ? `<div class="fact"><dt>Grew out of</dt><dd><a href="#${p.based_on}">${esc(at.get(p.based_on).name)}</a></dd></div>` : ''}${rel('First release', p.first_release)}${rel('Latest release', p.last_release)}${p.licence ? `<div class="fact"><dt>Licence</dt><dd>${esc(p.licence)}</dd></div>` : ''}${p.used_by ? `<div class="fact"><dt>Makers</dt><dd>${p.used_by.map((b) => `<a href="${BASE}${b}/">${esc(brandName.get(b))}</a>`).join(', ')}</dd></div>` : ''}</dl>${p.milestones ? `<details><summary>History</summary><ol class="history">${p.milestones.map((m) => `<li><time>${esc(m.date)}</time> ${m.version ? `<b>${esc(m.version)}</b>: ` : ''}${esc(m.what)}${c(m.source)}</li>`).join('')}</ol></details>` : ''}<p class="acts">${p.our_copy ? `<a href="https://github.com/printermuseum/${esc(p.our_copy)}">Source code, our copy</a>` : ''}${p.repo ? `<a href="${esc(p.repo)}">Original project</a>` : ''}${p.versions ? `<a href="${esc(p.repo)}/releases">${p.versions} versions to download</a>` : ''}${(p.downloads || []).filter((u) => !p.repo || !u.startsWith(p.repo)).slice(0, 2).map((u, i, l) => `<a href="${esc(u)}">Old versions${l.length > 1 ? ` ${i + 1}` : ''}</a>`).join('')}</p></article>`;
  };
  page('software/slicers/', { title: 'Slicers', desc: `${SLICERS.length} slicers and printing programs, where each came from, and where to get old versions.`, body: `<section class="intro small"><p class="crumb"><a href="${BASE}software/">Software</a></p><h1>${SLICERS.length} slicers and printing programs, and where each came from</h1><p>Most slicers in use today go back to two programs: Slic3r and Cura.</p></section><div class="filter needs-js">${finder('.program', 'main>section[id]', 'Find a program')}</div><nav class="jump" aria-label="On this page"><a href="#tree">Family tree</a>${KINDS.map(([k, n]) => `<a href="#${k}">${n}</a>`).join('')}</nav><section id="tree"><h2>Family tree</h2><div class="tree">${roots.map((p) => `<ul>${branch(p)}</ul>`).join('')}</div></section>${KINDS.map(([k, n]) => `<section id="${k}"><h2>${n}</h2><div class="programs">${sort(SLICERS.filter((p) => p.kind === k)).map(one).join('')}</div></section>`).join('')}` });
}
function software() {
  const s = readIf('software.json');
  if (!s) return page('software/', { title: 'Software', desc: 'Firmware and software for 3D printers.', body: '<h1>Software</h1><p>The list is being built.</p>' });
  page('software/', { title: 'Software', desc: `${s.projects.length} firmware and software projects for 3D printers, copied and kept up to date.`, body: `<section class="intro small"><h1>${s.projects.length.toLocaleString('en-US')} firmware, software and open hardware projects</h1><p>Each has a copy here that is brought up to date every day. If a project disappears, or rewrites its history, the copy stays.</p></section>${SLICERS.length || SOFTGUIDES.length ? `<section><h2>Start here</h2><ul class="guides">${SLICERS.length ? `<li><a href="${BASE}software/slicers/"><b>Slicers and where they came from</b></a><span>${SLICERS.length} programs from Skeinforge to today, with a family tree and old versions.</span></li>` : ''}${guideList(SOFTGUIDES).replace(/^<ul class="guides">|<\/ul>$/g, '')}</ul></section>` : ''}${MODS.general?.length ? `<p>Changes to a printer, such as a new toolhead or a Klipper setup, are on the <a href="${BASE}mods/">Mods</a> page.</p>` : ''}<div class="filter needs-js">${finder(".projects li", "main>section[id]", "Find a project")}</div><nav class="jump" aria-label="Kinds">${s.groups.map((g) => `<a href="#${g.id}">${esc(g.name)}</a>`).join('')}</nav>${s.groups.map((g) => `<section id="${g.id}"><h2>${esc(g.name)}</h2><ul class="projects">${s.projects.filter((p) => p.group === g.id).map((p) => `<li><a href="${esc(p.url)}"><b>${esc(p.name)}</b></a><span>${esc(p.description || '')}</span><small>from <a href="${esc(p.source_url)}">${esc(p.source)}</a>${p.licence ? `, ${esc(p.licence)}` : ', no licence stated'}${p.archived ? ', no longer developed' : ''}</small></li>`).join('')}</ul></section>`).join('')}` });
}
// ---- Boards, stepper drivers, hotends and extruders: one timeline each, with what each grew out of and led to. Accessories: by group.
const partLink = (x) => (x.part ? `<a href="${BASE}parts/${x.part}/">${esc(x.name)}</a>` : esc(x.name));
const OPEN = { full: 'Design files published', partial: 'Some design files published', no: 'Design never published' };
const row = (a, b) => (b ? `<div class="fact"><dt>${a}</dt><dd>${b}</dd></div>` : '');
const partBy = (p) => [p.maker, p.designer ? `designed by ${p.designer}` : ''].filter(Boolean).join(', ');
const partSources = (p) => `<ul>${p.sources.map((s) => `<li>${s.url ? `<a href="${esc(s.url)}">${esc(s.title)}</a>` : esc(s.title)}</li>`).join('')}</ul>`;
const partFacts = (p) => `${row(p.known_by ? 'Known by' : 'Released', [p.known_by ? day(p.known_by, true) : p.released ? day(p.released, true) : '', p.released_note ? `<small>${esc(p.released_note)}</small>` : ''].join(''))}${row('Grew out of', p.based_on.map((b) => partLink(b) + (b.note ? ` (${esc(b.note)})` : '')).join(', '))}${row('Led to', p.led_to.map(partLink).join(', '))}${p.facts.map((f) => row(esc(f.label), esc(f.value))).join('')}${row('Used in', p.used_in.map((m) => (m.machine ? `<a href="${BASE}${m.machine}/">${esc(m.name)}</a>` : esc(m.name))).join(', '))}${row('Design', [OPEN[p.open], p.licence].filter(Boolean).map(esc).join(', '))}`;

// ---- One page for each part, with its design files when the files repository has them.
const designName = (d) => (d.rev && !d.title.includes(d.rev) ? `${d.title}, ${/^[\d.]+$/.test(d.rev) ? `version ${d.rev}` : d.rev}` : d.title);
function designBody(p, d, h, anchor) {
  const head = (t) => `<${h} id="${anchor}-${t.toLowerCase().replace(/[^a-z0-9]+/g, '-')}">${t}</${h}>`;
  const what = `${p.name}${d.rev ? ` ${d.rev}` : ''}`;
  const links = (list) => list.filter(Boolean).map((x) => ({ url: x.url, name: x.name }));
  let out = '';
  // The versions sold: buttons that change the model (site.js), and the same list in words for a page without scripts.
  const versions = d.versions || [];
  const versionList = `<ul>${versions.map((v) => `<li><b>${esc(v.name)}</b>: ${esc(v.about)}</li>`).join('')}</ul>`;
  const versionFrom = versions.length ? `<p class="quiet">Versions, from: ${d.version_sources.map((s) => `<a href="${esc(s.url)}">${esc(s.title)}</a>`).join(', ')}.</p>` : '';
  const versionPick = versions.length ? `<div class="filter versions needs-js" role="group" aria-label="Version of ${esc(what)}">${versions.map((v, i) => `<button type="button" data-version="${esc(v.id)}" data-about="${esc(v.about)}"${v.picture ? ` data-picture="${esc(v.picture)}"` : ''} aria-pressed="${i === 0}">${esc(v.name)}</button>`).join('')}</div><p class="vabout needs-js" aria-live="polite">${esc(versions[0].about)}</p><noscript><p>Sold in these versions:</p>${versionList}</noscript>` : '';
  if (versions.length && !d.model) out += `<section class="prose">${head('Versions sold')}${versionList}${versionFrom}</section>`;
  if (d.model) out += `<section>${head('3D view')}${versionPick}${viewer('model', [d.model], `Load the 3D view${mb(d.model_size)}`, `3D view of ${what}`, { picture: d.picture, links: [{ url: d.model, name: 'The 3D model (GLB)' }] })}<p class="quiet">Drag to turn it, scroll or pinch to zoom.${d.colour_known ? '' : " The board's colour is not known."}</p>${versionFrom}</section>`;
  if (d.board?.name.endsWith('.kicad_pcb')) out += `<section>${head('Board layers')}${viewer('kicad', [d.board.url], `Show the board layers${mb(d.board.size)}`, `Board layers of ${what}`, { links: links([d.board]) })}</section>`;
  const sheets = d.schematics.filter((x) => x.name.endsWith('.kicad_sch')), drawn = d.schematics.filter((x) => x.name.endsWith('.svg'));
  const total = (list) => mb(list.reduce((n, x) => n + (x.size || 0), 0));
  if (sheets.length || drawn.length) {
    const many = (list) => (list.length > 1 ? `, ${list.length} sheets` : '');
    out += `<section>${head('Schematic')}${sheets.length ? viewer('kicad', sheets.map((x) => x.url), `Show the schematic${many(sheets)}${total(sheets)}`, `Schematic of ${what}`, { links: links(sheets) }) : viewer('svg', drawn.map((x) => x.url), `Show the schematic${many(drawn)}${total(drawn)}`, `Schematic of ${what}`, { links: links(drawn) })}</section>`;
  }
  const groups = [['original', "The maker's files"], ['converted', 'Converted by us'], ['view', 'For the viewers']];
  out += `<section>${head('Files')}${badgeKey(d.files.map((f) => f.badge))}<div class="filegroups">${groups.map(([k, title]) => {
    const list = d.files.filter((f) => f.kind === k);
    return list.length ? `<div><h4>${title}</h4><ul class="files">${list.map((f) => fileRow({ url: f.url, name: f.label, file: f.path, thumb: /\.(step|glb|kicad_pcb)$/.test(f.path) && d.picture, small: [f.path.split('/').at(-1), f.size ? kb(f.size) : ''], mark: f.badge })).join('')}</ul></div>` : '';
  }).join('')}</div><p class="quiet">${esc(d.licence)}, ${esc(d.credit)}. <a href="${esc(d.source_url)}">Where these came from</a>. <a href="${esc(d.repo)}">All files in our repository</a>.</p></section>`;
  const notes = [
    d.route,
    d.native ? '' : "Compare with the maker's file before you order boards from it.",
    d.colour_known ? (d.colour ? `The real board is ${d.colour}.` : '') : "The board's colour is not known.",
    d.model && d.components === 0 ? 'Only the files for making the board are published, with no list of parts, so it is shown bare.' : '',
    d.placeholders ? `There is no 3D view yet: ${plural(d.placeholders, 'part')} still ${d.placeholders === 1 ? 'has' : 'have'} no model.` : d.model ? '' : 'There is no 3D view yet.',
  ].filter(Boolean);
  out += `<section class="prose">${head(d.native ? 'About these files' : 'How we converted it')}<ul>${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul><p class="quiet">The maker's file is ${esc(d.format)}.</p></section>`;
  return out;
}
const partSoftware = (p) => (p.software.length ? `<section><h2>Software</h2><ul class="files software">${p.software.map((s) => `<li><span><a href="${esc(s.url)}">${esc(s.name)}</a></span><small>${SOFTWARE.by[s.by]}, ${SOFTWARE.state[s.state]}</small>${s.note ? `<span>${esc(s.note)}</span>` : ''}</li>`).join('')}</ul></section>` : '');
// The part's own photo, sized like a printer's; a board's rendered design picture comes second.
async function partPicture(p, size) {
  if (p.picture) return { ...(await picture(p.picture, size)), alt: p.name };
  const url = p.designs.find((d) => d.picture)?.picture;
  return url ? { url, alt: `${p.name}, rendered from its design files` } : null;
}
const img = (x, lazy) => `<img src="${esc(x.url)}"${x.w ? ` width="${x.w}" height="${x.h}"` : ''} alt="${esc(x.alt)}"${lazy ? ' loading="lazy"' : ''}>`;
async function partPages() {
  for (const p of PARTS) {
    const url = `parts/${p.key}/`;
    const [title, group] = [PARTKIND[p.kind][0], p.designs];
    const pic = await partPicture(p, 1100);
    const many = group.length > 1;
    const intro = `<p class="crumb"><a href="${BASE}parts/">Parts</a> / <a href="${BASE}parts/${p.kind}/#${esc(p.key.split('/').slice(1).join('-'))}">${title}</a></p><h1>${esc(p.name)}</h1><p class="quiet">${esc(partBy(p))}${p.aliases.length ? `. Also called ${esc(p.aliases.join(', '))}` : ''}</p><p class="lead">${esc(p.summary)}</p>${p.note ? `<p>${esc(p.note)}</p>` : ''}`;
    const about = p.text ? `<section class="prose${pic ? ' under' : ''}"><h2>About it</h2>${paras(p.text)}</section>` : ''; // beside the facts on a wide screen
    let body = pic
      ? `<header class="hero parthead${about ? ' story' : ''}"><div class="plinth">${img(pic)}</div><div class="label">${intro}<dl class="facts">${partFacts(p)}</dl></div>${about}</header>`
      : `<header class="hero parthead"><div>${intro}</div><dl class="facts">${partFacts(p)}</dl></header>`;
    if (many) body += `<nav class="jump designs" aria-label="Designs">${group.map((d, i) => `<a href="#design-${i + 1}">${esc(designName(d))}</a>`).join('')}</nav>`;
    body += group.map((d, i) => `<div class="design" id="design-${i + 1}">${many ? `<h2>${esc(designName(d))}</h2>` : ''}${designBody(p, d, many ? 'h3' : 'h2', `design-${i + 1}`)}</div>`).join('');
    if (about && !pic) body += about;
    const more = await Promise.all((p.pictures || []).map(async (x) => [x, await picture(x.src, 700)]));
    if (more.length) body += `<section><h2>Pictures</h2><div class="shots">${more.map(([x, i]) => `<figure><img src="${i.url}" width="${i.w}" height="${i.h}" loading="lazy" alt="${esc(x.caption)}"><figcaption>${esc(x.caption)}${x.licence ? `. ${esc(x.credit || 'Unknown')}, ${x.licence_url ? `<a href="${esc(x.licence_url)}">${esc(x.licence)}</a>` : esc(x.licence)}` : ''}</figcaption></figure>`).join('')}</div></section>`;
    const files = p.files.length ? `<section><h2>${group.length ? 'Elsewhere' : 'Files'}</h2>${badgeKey(p.files.map((f) => f.badge))}<ul class="files">${p.files.map((f) => fileRow({ url: f.url, name: f.title, file: /^https:\/\/(www\.)?git(hub|lab)\.com\/[^/]+\/[^/]+\/?$/.test(f.url) ? 'x' : new URL(f.url).pathname, kind: /^https:\/\/(www\.)?git(hub|lab)\.com\/[^/]+\/[^/]+\/?$/.test(f.url) ? 'source' : null, small: [f.note], mark: f.badge, thumb: f.thumbnail && apiUrl(f.thumbnail) })).join('')}</ul></section>` : '';
    body += partSoftware(p);
    body += `<div class="partfoot">${files}<section><h2>Sources</h2>${partSources(p).replace('<ul>', '<ul class="sources">')}</section></div>${p.edit_url ? `<p><a href="${esc(p.edit_url)}">Edit this entry</a> or <a href="${ask('1-fix-fact.yml', { title: `[fix] ${p.name}: `, page: `${SITE}/${url}` })}">tell us what is wrong</a>.</p>` : ''}`;
    page(url, { title: p.name, desc: p.summary, body, image: p.picture && await shareCard(url.replace(/\/$/, ''), [pic]), card: { over: [p.maker, p.year].filter(Boolean).join(', ') }, md: partMd(p, { site: SITE, byKey }) });
  }
}
// Entries that moved to another kind: their old anchors and addresses point on.
const MOVED = {
  ...Object.fromEntries(['allegro/a3982', 'allegro/a4982', 'pololu/a4983', 'pololu/a4988', 'pololu/drv8825', 'ti/drv8811', ...['2100', '2130', '2660', '2208', '2209', '5160'].map((n) => `trinamic/tmc${n}`)].map((x) => [`boards/drivers/${x.split('/')[1]}`, `drivers/${x}`])),
  'boards/joem/stepstick': 'drivers/joem/stepstick',
  ...Object.fromEntries(['palette', 'palette-plus', 'palette-2', 'palette-3'].map((x) => [`extruders/mosaic/${x}`, `accessories/mosaic/${x}`])),
};
const movedFrom = (kind) => Object.entries(MOVED).map(([from, to]) => [from, PARTS.find((p) => p.key === to)]).filter(([from, p]) => p && from.startsWith(`${kind}/`));
function movedPages() {
  for (const [from, p] of Object.keys(PARTKIND).flatMap(movedFrom)) {
    page(`parts/${from}/`, { title: p.name, desc: `${p.name} has moved.`, body: `<p>${esc(p.name)} is now <a href="${BASE}parts/${p.key}/">here</a>.</p>` });
    pages.pop(); // not for the sitemap
  }
}
// Stepper drivers by the chip they carry, because that is what people ask for.
const CHIPS = [['a49', 'Allegro A4988 family', /\bA(3982|498[2-8]|5984)|StepStick$/], ['drv88', 'Texas Instruments DRV8825 family', /DRV88|Cool Stepper/], ['tmc', 'Trinamic TMC', /TMC|Silent2|\bS2(209|210|240)|5160|5161|2160|SD22|BSD2/], ['other', 'Other chips', /./]];
const chipOf = (p) => CHIPS.find(([, , re]) => re.test(p.name) || re.test(p.facts.find((f) => f.label === 'Chip')?.value || ''))[0];
const cardId = (p) => p.key.split('/').slice(1).join('-');
async function parts() {
  if (!PARTS.length) return;
  const kinds = Object.keys(PARTKIND).filter((k) => PARTS.some((p) => p.kind === k));
  const thumbs = new Map(await Promise.all(PARTS.map(async (p) => [p.key, await partPicture(p, 440)])));
  const tabs = (now) => `<nav class="jump" aria-label="Parts">${kinds.map((k) => `<a href="${BASE}parts/${k}/"${k === now ? ' aria-current="page"' : ''}>${PARTKIND[k][0]}</a>`).join('')}</nav>`;
  const seen = (list) => list.filter((p) => thumbs.get(p.key));
  const span = (list) => { const y = list.map((p) => p.year).filter(Boolean); return y.length ? `, ${Math.min(...y)} to ${Math.max(...y)}` : ''; };
  const FACE = { hotends: 'hotends/e3d/v6', extruders: 'extruders/bondtech/lgx' }; // else the oldest with a picture
  const tile = (href, name, list, words) => { const all = seen(list), p = all.find((x) => x.key === FACE[x.kind]) || all[0]; return `<a class="exhibit" href="${href}"><span class="stand">${p ? img({ ...thumbs.get(p.key), alt: '' }, true) : ''}</span><span class="placard"><b>${name}</b><span>${words}</span></span></a>`; };
  page('parts/', { image: await shareCard('parts', kinds.map((k) => { const l = seen(PARTS.filter((p) => p.kind === k && p.picture)); return thumbs.get((l.find((x) => x.key === FACE[k]) || l[0])?.key); })), title: 'Parts', desc: 'How printer boards, stepper drivers, hotends and extruders developed year by year, and the accessories people add beside a printer.', body: `<section class="intro small"><h1>Parts and accessories</h1><p>What printers were built from, where each part came from, and what people add beside a printer.</p></section><div class="wall kinds">${kinds.map((k) => { const l = PARTS.filter((p) => p.kind === k); return tile(`${BASE}parts/${k}/`, PARTKIND[k][1], l, `${l.length}${span(l)}`); }).join('')}</div>` });
  for (const k of kinds) {
    const list = PARTS.filter((p) => p.kind === k);
    const when = (p) => (p.year ? ` <span class="quiet">${p.known_by ? 'by ' : ''}${p.year}</span>` : '');
    const yr = (p) => (p.year && (k === 'accessories' || k === 'drivers' || p.group) ? ` <span class="yy">${p.year}</span>` : ''); // under a year heading it would say it twice
    // Pictures first; what has none yet is a short list below them, so there are no empty frames.
    const card = (p) => `<a class="exhibit" id="${esc(cardId(p))}" href="${BASE}parts/${p.key}/" data-maker="${esc(p.maker)}"><span class="stand">${img(thumbs.get(p.key), true)}</span><span class="placard"><b>${esc(p.name)}</b><span>${esc(p.maker)}${yr(p)}</span></span></a>`;
    const line = (p) => `<li id="${esc(cardId(p))}" data-maker="${esc(p.maker)}"><a href="${BASE}parts/${p.key}/">${esc(p.name)}</a> <span class="quiet">${esc(p.maker)}${yr(p)}</span></li>`;
    const shelf = ({ id, name, items, cls = 'partgroup' }) => {
      const rest = items.filter((p) => !thumbs.get(p.key));
      return `<section class="${cls}" id="${id}"><h2>${name}</h2><div>${seen(items).length ? `<div class="wall">${seen(items).map(card).join('')}</div>` : ''}${rest.length ? `<ul class="more">${rest.map(line).join('')}</ul>` : ''}</div></section>`;
    };
    const byYear = (l) => [...new Set(l.map((p) => p.year))].map((y) => ({ id: `year-${y ?? 'unknown'}`, name: y ?? 'Year not known', items: l.filter((p) => p.year === y), cls: 'partyear' }));
    const named = (groups, of) => groups.map(([g, name]) => ({ id: `group-${g}`, name, items: list.filter((p) => of(p) === g) })).filter((x) => x.items.length);
    const side = k === 'boards' ? named(Object.entries(BOARDGROUPS), (p) => p.group) : [];
    const shelves = k === 'accessories' ? named(Object.entries(GROUPS), (p) => p.group) : k === 'drivers' ? named(CHIPS, chipOf) : byYear(list.filter((p) => !p.group));
    // The family tree: each part under the first one it grew out of.
    const by = new Map(list.map((p) => [p.key, p]));
    const parent = (p) => p.based_on.map((b) => b.part).find((x) => by.has(x) && x !== p.key);
    const under = Map.groupBy(list, parent);
    const branch = (p) => `<li>${partLink({ part: p.key, name: p.name })}${when(p)}${under.has(p.key) ? `<ul>${under.get(p.key).map(branch).join('')}</ul>` : ''}</li>`;
    const roots = (under.get(undefined) || []).filter((p) => under.has(p.key));
    const tree = k === 'accessories' || !roots.length ? '' : `<section id="tree"><h2>Family tree</h2><p>Each one sits under what it grew out of. Where it had two parents, the closer one is used.</p><div class="tree">${roots.map((p) => `<ul>${branch(p)}</ul>`).join('')}</div></section>`;
    const makers = [...new Set(list.map((p) => p.maker))].sort((a, b) => a.localeCompare(b));
    const pick = `<div class="filter needs-js">${finder("[data-maker]", ".partgroup,.partyear", "Find a part")}<select id="maker" aria-label="Show one maker"><option value="">All makers</option>${makers.map((m) => `<option>${esc(m)}</option>`).join('')}</select></div>`;
    const jump = [...(k === 'drivers' ? shelves : side).map((s) => [s.id, s.name]), ...(tree ? [['tree', 'Family tree']] : [])];
    const menu = k === 'accessories' ? `<nav class="wall groups" aria-label="Groups">${shelves.map((s) => tile(`#${s.id}`, s.name, s.items, String(s.items.length))).join('')}</nav>` : jump.length ? `<nav class="jump" aria-label="On this page">${jump.map(([id, name]) => `<a href="#${id}">${name}</a>`).join('')}</nav>` : '';
    const moved = movedFrom(k);
    const where = [...new Set(moved.map(([, p]) => p.kind))];
    const pointer = moved.length ? `<p class="quiet">${moved.map(([from]) => `<span id="${from.split('/').slice(1).join('-')}"></span>`).join('')}${where.includes('drivers') ? 'Stepper drivers' : "Mosaic's Palette boxes"} are now under ${where.map((w) => `<a href="${BASE}parts/${w}/${w === 'accessories' ? '#group-multi-material' : ''}">${PARTKIND[w][0].toLowerCase()}</a>`).join(' and ')}.</p>` : '';
    const how = k === 'accessories' ? 'by what they do' : k === 'drivers' ? 'by chip' : 'year by year';
    page(`parts/${k}/`, { image: await shareCard(`parts-${k}`, spread(list.filter((p) => p.picture), 4).map((p) => thumbs.get(p.key))), title: PARTKIND[k][1], md: partsMd(PARTKIND[k][1], list, { site: SITE, byKey }), desc: `${PARTKIND[k][1]} for desktop 3D printers, ${how}.`, cls: 'parts', body: `<section class="intro small"><h1>${PARTKIND[k][1]}, ${how}</h1></section>${tabs(k)}${menu}${pick}${[...shelves, ...side].map(shelf).join('')}${tree}${pointer}` });
  }
}
// ---- One page for each year: what came out, and what people wrote and filmed at the time.
async function yearPages() {
  if (!COVER.items.length) return;
  const all = [...new Set([...known, ...COVER.items.map((i) => Number(i.date.slice(0, 4)))])].sort((a, b) => a - b);
  const of = (y) => ({ out: machines.filter((m) => m.year === y), said: COVER.items.filter((i) => i.date.startsWith(`${y}`)), inside: PARTS.filter((p) => p.year === y) });
  page('years/', { image: await cardOf('years', all.map((y) => of(y).out.find((m) => m.picture?.src))), title: 'Years', desc: 'What came out each year, and what people wrote and filmed about it at the time.', body: `<section class="intro small"><h1>What came out when</h1><p>Each year has its new printers, and the posts and videos people made at the time, in the order they appeared.</p></section><ol class="years">${all.map((y) => { const x = of(y); return `<li><a href="${BASE}years/${y}/">${y}</a><span>${x.out.length ? esc(x.out.slice(0, 5).map((m) => m.full_name).join(', ')) + (x.out.length > 5 ? ` and ${x.out.length - 5} more` : '') : 'No printers dated to this year yet'}<small>${plural(x.said.length, 'post or video', 'posts and videos')}</small></span></li>`; }).join('')}</ol>
<section class="prose"><h2>Whose posts and videos</h2>${COVER.authors.map((a) => `<h3><a href="${esc(a.home)}">${esc(a.name)}</a></h3><p>${esc(a.about || '')} ${a.count.toLocaleString('en')} listed.</p>${a.missing ? `<details><summary>What is left out</summary><p>${esc(a.missing)}</p></details>` : ''}`).join('')}</section>` });
  for (const [n, y] of all.entries()) {
    const x = of(y);
    const months = [...new Set(x.said.map((i) => i.date.slice(5, 7)))].sort((a, b) => (a || '99').localeCompare(b || '99'));
    page(`years/${y}/`, { image: await cardOf(`years-${y}`, x.out), title: `${y}`, desc: `3D printers that came out in ${y}, and what people wrote and filmed about them.`, body: `<section class="intro small"><h1>${y}</h1></section>${x.out.length ? `<section><h2>New printers</h2>${await wall(x.out, 'brand')}</section>` : ''}${x.inside.length ? `<section><h2>New parts</h2><p>${x.inside.map((p) => partLink({ part: p.key, name: p.name })).join(', ')}</p></section>` : ''}${x.said.length ? `<section><h2>Written and filmed that year</h2>${months.map((k) => `<div class="month"><h3>${k ? MONTHS[Number(k) - 1] : 'Month not known'}</h3>${coverList(x.said.filter((i) => i.date.slice(5, 7) === k))}</div>`).join('')}</section>` : ''}<nav class="pager" aria-label="Other years">${n ? `<a rel="prev" href="${BASE}years/${all[n - 1]}/">${all[n - 1]}</a>` : '<span></span>'}${n < all.length - 1 ? `<a rel="next" href="${BASE}years/${all[n + 1]}/">${all[n + 1]}</a>` : ''}</nav>` });
  }
}
// ---- Mods that fit many printers, and which printers have mods of their own
const MODGROUPS = { toolheads: 'Toolheads, extruders and probes', motion: 'Frame and motion', 'multi-material': 'Multi-material', electronics: 'Electronics', firmware: 'Firmware', remote: 'Remote control and cameras', slicing: 'Slicing', accessories: 'Accessories' };
async function mods() {
  const general = MODS.general || [];
  if (!general.length) return;
  const groups = [...new Set([...Object.keys(MODGROUPS), ...general.map((x) => x.group)])].filter((g) => general.some((x) => x.group === g));
  const name = (g) => MODGROUPS[g] || g;
  const count = new Map();
  for (const x of [...(MODS.mods || []), ...(MODS.links || [])]) count.set(x.machine, (count.get(x.machine) || 0) + 1);
  const total = [...count.values()].reduce((a, b) => a + b, 0);
  const brands = idx.brands.map((b) => [b, machines.filter((m) => m.brand === b.id && count.has(m.key)).sort((x, y) => count.get(y.key) - count.get(x.key))]).filter(([, l]) => l.length);
  const desc = `${general.length} mods that fit many printers, and ${total.toLocaleString('en-US')} more on the pages of ${count.size} printers.`;
  page('mods/', { image: await cardOf('mods', machines.filter((m) => m.picture?.src && count.has(m.key)).sort((a, b) => count.get(b.key) - count.get(a.key)).slice(0, 4)), title: 'Mods', desc, md: modsMd({ general, groups, name, brands, count, desc, site: SITE }), body: `<section class="intro small"><h1>Mods</h1><p>${desc} We link to them; we have not tested them. <a href="${REPO}/issues/new?template=7-add-mod.yml">Add a mod</a></p></section><nav class="jump" aria-label="On this page"><a href="#by-printer">By printer</a>${groups.map((g) => `<a href="#${g}">${esc(name(g))}</a>`).join('')}</nav><section id="by-printer"><h2>Mods for one printer</h2><dl class="facts wide">${brands.map(([b, l]) => `<div class="fact"><dt>${esc(b.name)}</dt><dd>${l.map((m) => `<a href="${BASE}${m.key}/#mods">${esc(m.name)}</a> (${count.get(m.key)})`).join(', ')}</dd></div>`).join('')}</dl></section>${groups.map((g) => `<section id="${g}"><h2>${esc(name(g))}</h2>${modList(general.filter((x) => x.group === g), { mods: general })}</section>`).join('')}` });
}
// ---- Community builds: printers somebody designed and built. They are not machines, so no timeline, brand or count has them.
const buildsFrom = (key) => BUILDS.filter((b) => b.based_on.some((x) => x.machine === key));
const buildList = (list) => `<ul class="guides">${list.map((b) => `<li><a href="${BASE}community/${b.id}/"><b>${esc(b.name)}</b></a><span>${esc(b.designer)}, ${b.year}. ${esc(b.summary)}</span></li>`).join('')}</ul>`;
const plainShot = (b) => b.photos.find((p) => p.stock && p.background === 'plain');
async function community() {
  if (!BUILDS.length) return;
  const cards = await Promise.all(BUILDS.map(async (b) => {
    const p = await picture(plainShot(b)?.src, 440);
    return `<a class="exhibit" href="${BASE}community/${b.id}/"><span class="stand">${p ? `<img src="${p.url}" width="${p.w}" height="${p.h}" alt="" loading="lazy">` : `<span class="words" aria-hidden="true">${esc(b.name)}</span>`}</span><span class="placard"><b>${esc(b.name)}</b><span>${esc(b.designer)}, ${b.year}</span><span>${esc(b.summary)}</span></span></a>`;
  }));
  const about = 'Printers that somebody designed and built, but that were never a product or a widely built design.';
  page('community/', { image: await shareCard('community', await Promise.all(spread(BUILDS.map(plainShot).filter(Boolean), 4).map((s) => picture(s.src, 440)))), title: 'Community builds', desc: about, md: communityMd.list(BUILDS, { site: SITE }), body: `<section class="intro small"><h1>Community builds</h1><p>${about} <a href="${REPO}/blob/main/CONTRIBUTING.md#community-builds">Add yours</a>.</p>${GUIDES.filter((g) => g.section === 'community').map((g) => `<p><a href="${BASE}${guideUrl(g)}">${esc(g.link)}</a></p>`).join('')}</section><div class="wall builds">${cards.join('')}</div>` });
  for (const b of BUILDS) {
    const S = b.sources;
    noteSources = S;
    const shots = [];
    for (const p of b.photos) shots.push([p, await picture(p.src, 1100)]);
    const fact = (f) => `<div class="fact"><dt>${esc(f.label)}</dt><dd>${esc(f.value)}${cite(f, S)}${f.note ? `<small>${note(f.note)}</small>` : ''}</dd></div>`;
    const from = (x) => `<li>${x.machine && byKey.has(x.machine) ? `<a href="${BASE}${x.machine}/">${esc(byKey.get(x.machine).full_name)}</a>` : `<a href="${esc(x.url)}">${esc(x.name)}</a>`}${x.what ? `: ${esc(x.what.toLowerCase())}` : ''}${x.licence ? `, ${esc(x.licence)}` : ''}${x.machine && x.url ? ` (<a href="${esc(x.url)}">design files</a>)` : ''}${cite(x, S)}</li>`;
    let body = `<header class="head"><p class="crumb"><a href="${BASE}community/">Community builds</a></p><h1>${esc(b.name)}</h1><p class="lead">${esc(b.summary)}</p><p class="quiet">Designed and built by ${esc(b.designer)}, ${b.year}.</p></header><section class="prose">${paras(b.text)}${!shots.length && b.links.length ? `<p><a href="${esc(b.links[0].url)}">${esc(b.links[0].title)}</a></p>` : ''}</section>`;
    body += `<section class="prose"><h2>Facts</h2><dl class="facts wide">${b.facts.map(fact).join('')}</dl></section>`;
    if (b.differences.length) body += `<section class="prose"><h2>What it does differently</h2><ul>${b.differences.map((x) => `<li>${esc(x.text)}${cite(x, S)}</li>`).join('')}</ul></section>`;
    if (b.based_on.length) body += `<section class="prose"><h2>Based on</h2><ul>${b.based_on.map(from).join('')}</ul></section>`;
    if (shots.length) body += `<section><h2>Pictures</h2><div class="shots">${shots.map(([p, i]) => `<figure><img src="${i.url}" width="${i.w}" height="${i.h}" loading="lazy" alt="${esc(p.alt || p.caption)}"><figcaption>${esc(p.caption)}${p.licence ? `. ${esc(p.credit || 'Unknown')}, ${esc(p.licence)}` : ''}</figcaption></figure>`).join('')}</div></section>`;
    if (b.files.length) body += `<section><h2>Files</h2>${badgeKey(b.files.map((f) => f.badge))}<ul class="files">${b.files.map((f) => fileRow({ url: fileUrl(f), orig: original(f), name: f.name, kind: f.kind, thumb: f.thumbnail && apiUrl(f.thumbnail), about: f.description, small: [f.size ? kb(f.size) : '', /^not stated$/i.test(f.licence) ? 'licence not stated' : f.licence, f.status === 'archived' ? '' : (f.sha256 ? 'copy kept, not published here' : 'not archived yet')], mark: f.badge, sum: f.sha256 })).join('')}</ul></section>`;
    const how = GUIDES.filter((g) => g.text.includes(`${SITE_HOME}community/${b.id}/`));
    if (how.length) body += `<section><h2>Guides</h2>${guideList(how, 'link')}</section>`;
    body += `<section class="prose"><h2>Links</h2><ul>${b.links.map((l) => `<li><a href="${esc(l.url)}">${esc(l.title)}</a></li>`).join('')}</ul></section>${sourceList(S)}${b.edit_url ? `<p><a href="${esc(b.edit_url)}">Edit this entry</a> or <a href="${ask('1-fix-fact.yml', { title: `[fix] ${b.name}: `, page: `${SITE}/community/${b.id}/` })}">tell us what is wrong</a>.</p>` : ''}`;
    page(`community/${b.id}/`, { title: b.name, desc: b.summary, body, image: shots[0] && await shareCard(`community-${b.id}`, [shots[0][1]]), card: { over: `${b.designer}, ${b.year}` }, md: communityMd.one(b, { site: SITE, byKey, fileUrl, abs: (p) => `${SITE}/api/v1/${p}` }) });
  }
}
function help() {
  const printer = 'Printrbot Simple Pro';
  page('help/', { title: 'Help', desc: 'Get help with a 3D printer from your own AI assistant, report a mistake, or add a printer.', body: `<article class="prose"><h1>Help</h1>
<h2>Ask your AI about a printer</h2><p>Paste this into any AI assistant that can open web pages, and change the printer to yours.</p>${prompt(`Read ${SITE}/llms.txt and help me with my ${printer}.`)}
<p>It can look up the specs, board, firmware, manuals and CAD here, with their sources. It can also write a report or request for you to send. Every printer page has its own line to copy at the bottom.</p>
<p>AI assistants make mistakes. Check what they say against the page before you flash firmware or touch wiring.</p>
<h2>Something is wrong</h2><p>Use "Something is wrong" at the bottom of the printer's page, or <a href="${ask('1-fix-fact.yml')}">open the form</a>. A link or a measurement from a stock machine helps us fix it quickly.</p>
<h2>Your printer is missing</h2><p><a href="${ask('2-request-machine.yml')}">Request it</a>: the name is enough. If you know its specs, <a href="${ask('3-new-machine.yml')}">fill in the longer form</a>, or send a <a href="${REPO}/blob/main/CONTRIBUTING.md">pull request</a>. A rough one is a good start, and we can finish it with you.</p>
<h2>You have files or CAD</h2><p><a href="${ask('4-add-files.yml')}">Send firmware or a manual</a>, or <a href="${ask('5-add-cad.yml')}">send CAD</a>. The maker's own CAD goes in as it is. CAD that you or someone else drew is welcome too, and we <a href="${REPO}/blob/main/docs/cad.md">check it against a real machine</a> before we publish it.</p>
<h2>Install it as a tool</h2><p>There is a <a href="${AGENT}">skill and an MCP server</a> for assistants that support them. In Claude Code:</p>${prompt('/plugin marketplace add printermuseum/agent')}${prompt('/plugin install printer-museum@printer-museum')}<p>For other apps, add an MCP server with this command (it needs Node.js and git):</p>${prompt('npx -y github:printermuseum/agent')}
<p>Building something? Use the <a href="${BASE}llms.txt">llms.txt</a> or the <a href="${REPO}/blob/main/docs/API.md">JSON API</a>.</p>
<h2>Anything else</h2><p><a href="${ask('9-other.yml')}">Ask a question, or tell us that the site is broken</a>. All reports are public on GitHub, and you need a free account there.</p></article>` });
}
function rest() {
  page('search/', { title: 'Search', desc: 'Search the archive.', body: '<h1>Search</h1><form class="bigsearch" role="search"><input type="search" name="q" aria-label="Search the archive" autofocus></form><div id="results" aria-live="polite"><noscript>Search needs JavaScript. The timeline and brand pages work without it.</noscript></div>' });
  page('about/', { title: 'About', desc: 'What the Printer Museum Archives keep, and how to help.', body: `<article class="prose"><h1>About</h1><p>Desktop 3D printers outlive the companies that made them. Then the manuals, firmware and cloud services go. The Printer Museum Archives keep what is needed to run, repair and rebuild them.</p>
<h2>What is on a page</h2><p>Each printer is shown as it was sold. Changes people made later are listed apart. Every fact has a numbered source. Where sources disagree, both answers are shown, and where we found none, the page says so.</p>
<h2>3D models</h2><p>Models open in SolidCraft in your browser, or download as STEP. Where a maker published its own CAD, that comes first, untouched.</p>
<h2>Add something</h2><p>A missing printer, a better source, a manual from a drawer: <a href="${REPO}/issues/new/choose">open an issue</a>. No coding needed. To edit the data yourself, see <a href="${REPO}/blob/main/CONTRIBUTING.md">how to contribute</a>.</p>
<h2>Files and licences</h2><p>Archived files belong to their makers and keep their own licences, shown beside each one. Something here that shouldn't be? <a href="${ask('9-other.yml', { page: '' })}">Open an issue</a> and we will review it.</p>
<h2>Use the data</h2><p>Everything on this site comes from a <a href="${BASE}api/v1/index.json">JSON API</a> you can use too. <a href="${REPO}/blob/main/docs/API.md">How it works</a>.</p></article>` });
  page('404.html', { title: 'Page not found', desc: 'Page not found', body: `<h1>There is no page here</h1><p><a href="${BASE}">Go to the timeline</a>, search for the printer above, or <a href="${ask('2-request-machine.yml')}">request it</a>.</p>${moved()}` });
}

// Files that used to be at api/v1/assets keep working: site.js sends their old address on to the repository,
// or for a STEP file to its compressed copy.
function moved() {
  if (!idx.files_url) return '';
  return `<div id="moved" data-from="${BASE}api/v1/assets/" data-to="${esc(idx.files_url)}" data-text="${TEXT_KINDS.join(' ')}" data-packed="${OFFSITE.packed.join(' ')}"><p hidden><a>Get the file</a></p></div><noscript><p>Looking for a file under api/v1/assets? It is in <a href="${REPO}/tree/main">our repository on GitHub</a>, at the path that follows "assets/" in the address. STEP files are on this site, with ".gz" added to the address.</p></noscript>`;
}
function forAgents() {
  write('printers.md', printersMd(machines, { site: SITE }));
  write('llms.txt', llms({ site: SITE, repo: REPO, brands: idx.brands, machines, agentRepo: AGENT, builds: BUILDS, kinds: Object.entries(PARTKIND).map(([k, v]) => [k, v[1], PARTS.filter((p) => p.kind === k).length]).filter((x) => x[2]) }));
  write('robots.txt', `User-agent: *\nAllow: /\n\n${idx.site_url ? `Sitemap: ${idx.site_url}/sitemap.txt\n` : ''}`);
}

fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(here, 'static'), out, { recursive: true });
await home(); await brands();
await Promise.all(idx.brands.map((b) => brand(b.id)));
for (let i = 0; i < machines.length; i += 6) await Promise.all(machines.slice(i, i + 6).map((m) => machine(m.key)));
await compare(); await files(); await mods(); await guides(); slicers(); software(); await parts(); await partPages(); movedPages(); await yearPages(); await community(); help(); rest(); forAgents();
const cardFiles = pages.filter((u) => u && !u.endsWith('.html')).map((u) => fs.readFileSync(path.join(out, u, 'index.html'), 'utf8').match(/property="og:image" content="[^"]*\/(img\/[^"]+)"/)?.[1]);
if (idx.site_url && new Set(cardFiles).size !== cardFiles.length) throw new Error(`two pages share one preview picture: ${cardFiles.find((f, i) => cardFiles.indexOf(f) !== i)}`);
for (let i = 0; i < wordCards.length; i += 8) await Promise.all(wordCards.slice(i, i + 8).map(([file, c]) => wordCard(file, c)));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
if (idx.site_url) fs.writeFileSync(path.join(out, 'sitemap.txt'), pages.filter((p) => !p.endsWith('.html')).map((p) => `${idx.site_url}/${p}`).join('\n') + '\n');
console.log(`${pages.length} pages, ${cut.size} pictures, ${wordCards.length} cards of words → ${out}`);
