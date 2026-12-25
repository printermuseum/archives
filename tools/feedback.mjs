#!/usr/bin/env node
// Reads what visitors sent (Cloudflare D1) and acts on it. Votes are only counted. Nothing becomes an issue unless you name it.
//   node tools/feedback.mjs                 votes and new notes
//   node tools/feedback.mjs issue 12 15     one public GitHub issue for these notes (same printer), then mark them
//   node tools/feedback.mjs done 13 14      handled, or spam
// Needs an API token with "D1: Edit" in ~/.secrets/cloudflare-museum (or MUSEUM_CF_TOKEN_FILE).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'printermuseum/archives';
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Printers we already have whose name is in the text, so a request for one of them is seen at once. */
export function known(text, machines) {
  const t = ` ${plain(text)} `;
  return machines.filter((m) => m.names.some((n) => plain(n).length > 3 && t.includes(` ${plain(n)} `))).map((m) => m.key);
}
/** A visitor's words as quoted text: no @mentions, no links to other issues, no HTML. */
export const quoted = (s) => s.replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;')).replace(/([@#])(?=\w)/g, '$1\u2060').split('\n').map((l) => `> ${l}`).join('\n');
export function issueFor(notes, title) {
  const request = notes[0].kind === 'request';
  return {
    title: title || (request ? `[request] ${notes[0].text.split('\n')[0].slice(0, 80)}` : `[feedback] ${notes[0].page}`),
    labels: request ? ['request'] : [],
    body: `${request ? 'Asked for' : 'Reported'} on the site${request ? '' : `, on https://printermuseum.xyz${notes[0].page}`}. ${notes.length > 1 ? `${notes.length} notes.` : ''}\n\n${notes.map((n) => quoted(n.text)).join('\n\n')}\n`,
  };
}
function machines() {
  const out = [];
  for (const b of fs.readdirSync(path.join(ROOT, 'brands'))) {
    const brand = YAML.parse(fs.readFileSync(path.join(ROOT, 'brands', b, 'brand.yaml'), 'utf8')).name;
    for (const m of fs.readdirSync(path.join(ROOT, 'brands', b))) {
      const f = path.join(ROOT, 'brands', b, m, 'machine.yaml');
      if (!fs.existsSync(f)) continue;
      const d = YAML.parse(fs.readFileSync(f, 'utf8'));
      out.push({ key: `${b}/${m}`, names: [`${brand} ${d.name}`, d.name, ...(d.aliases || [])] });
    }
  }
  return out;
}

async function database() {
  const file = process.env.MUSEUM_CF_TOKEN_FILE || path.join(os.homedir(), '.secrets/cloudflare-museum');
  if (!fs.existsSync(file)) throw new Error(`No Cloudflare token at ${file}. Save one with: secret-set cloudflare-museum`);
  const headers = { authorization: `Bearer ${fs.readFileSync(file, 'utf8').trim()}`, 'content-type': 'application/json' };
  const call = async (p, init = {}) => {
    const r = await fetch(`https://api.cloudflare.com/client/v4${p}`, { ...init, headers });
    const j = await r.json();
    if (!j.success) throw new Error(`Cloudflare: ${j.errors?.map((e) => e.message).join('; ') || r.status}`);
    return j.result;
  };
  for (const a of await call('/accounts')) {
    const db = (await call(`/accounts/${a.id}/d1/database?name=museum-feedback`)).find((d) => d.name === 'museum-feedback');
    if (db) return async (sql, params = []) => (await call(`/accounts/${a.id}/d1/database/${db.uuid}/query`, { method: 'POST', body: JSON.stringify({ sql, params }) }))[0].results;
  }
  throw new Error('This token sees no database called museum-feedback.');
}

async function main([cmd = 'read', ...rest]) {
  const at = rest.indexOf('--title');
  const title = at < 0 ? '' : rest.splice(at, 2)[1];
  const ids = rest.map(Number);
  if (!['read', 'issue', 'done'].includes(cmd) || ids.some((n) => !Number.isInteger(n)) || (cmd !== 'read' && !ids.length)) throw new Error('Use: feedback.mjs [read | issue ID… [--title "…"] | done ID…]');
  const sql = await database();
  const marks = ids.map(() => '?').join(',');
  if (cmd === 'done') {
    await sql(`UPDATE notes SET status = 'done' WHERE id IN (${marks})`, ids);
    return console.log(`Marked ${ids.length} as done.`);
  }
  if (cmd === 'issue') {
    const notes = await sql(`SELECT * FROM notes WHERE status = 'new' AND id IN (${marks}) ORDER BY id`, ids);
    if (notes.length !== ids.length) throw new Error('Some of these notes do not exist or were handled before.');
    if (new Set(notes.map((n) => n.kind)).size > 1) throw new Error('Do requests and mistakes in separate issues.');
    const i = issueFor(notes, title);
    const url = execFileSync('gh', ['issue', 'create', '-R', REPO, '--title', i.title, '--body-file', '-', ...i.labels.flatMap((l) => ['--label', l])], { input: i.body, encoding: 'utf8' }).trim();
    await sql(`UPDATE notes SET status = ? WHERE id IN (${marks})`, [`issue ${url.split('/').pop()}`, ...ids]);
    return console.log(url);
  }
  const all = await sql('SELECT page, SUM(vote = 1) AS up, SUM(vote = -1) AS down FROM votes GROUP BY page ORDER BY down DESC, up DESC');
  const sum = (k) => all.reduce((n, r) => n + r[k], 0);
  console.log(`Votes: ${sum('up')} up, ${sum('down')} down, on ${all.length} pages.`);
  for (const r of all.filter((x) => x.down).slice(0, 10)) console.log(`  ${r.page}  ${r.down} down, ${r.up} up`);
  const notes = await sql("SELECT * FROM notes WHERE status = 'new' ORDER BY kind, id");
  const list = machines();
  console.log(`\nNew notes: ${notes.length}`);
  for (const n of notes) {
    const have = n.kind === 'request' ? known(n.text, list) : [];
    console.log(`\n${n.id}  ${n.day}  ${n.kind === 'request' ? 'MISSING PRINTER' : `WRONG on ${n.page}`}${have.length ? `  (we have ${have.slice(0, 4).join(', ')})` : ''}\n${n.text.replace(/^/gm, '    ')}`);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
