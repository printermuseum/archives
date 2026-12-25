#!/usr/bin/env node
// Reads what visitors sent (Cloudflare D1) and acts on it. Votes are only counted. Nothing becomes an issue unless you name it.
//   node tools/feedback.mjs                 votes and new notes
//   node tools/feedback.mjs show 12 15      the public issue these notes would make; changes nothing
//   node tools/feedback.mjs issue 12 15     one public GitHub issue for these notes (same printer), then mark them
//   node tools/feedback.mjs done 13 14      handled
//   node tools/feedback.mjs spam 16         rubbish
//   node tools/feedback.mjs back 16         make it new again
// The same as a page with buttons: node tools/feedback-server.mjs
// Needs an API token in ~/.secrets/cloudflare-museum (or MUSEUM_CF_TOKEN_FILE), see docs/feedback.md.
import { fileURLToPath } from 'node:url';
import { clean } from '../feedback/rules.js';
import { database, grouped, machines, store } from './lib/feedback.mjs';

const USE = 'Use: feedback.mjs [read | show ID… | issue ID… [--title "…"] | done ID… | spam ID… | back ID…]';

/** `open` gives the store, so a wrong command says so before anything asks Cloudflare. */
export async function main(args, { open = async () => store(await database()), list = machines, print = console.log } = {}) {
  const [cmd = 'read', ...rest] = args;
  const at = rest.indexOf('--title');
  const title = at < 0 ? '' : rest.splice(at, 2)[1];
  const ids = rest.map(Number);
  if (!['read', 'show', 'issue', 'done', 'spam', 'back'].includes(cmd) || (at >= 0 && !title) || ids.some((n) => !Number.isInteger(n)) || (cmd === 'read') !== !ids.length) throw new Error(USE);
  const db = await open();
  if (cmd === 'show') { const i = await db.draft(ids, title); return print(`${i.title}\n\n${i.body}`); }
  if (cmd === 'issue') return print(await db.issue(ids, { title }));
  if (cmd === 'back') return print(`New again: ${await db.back(ids)}.`);
  if (cmd !== 'read') return print(`Marked as ${cmd}: ${await db.close(ids, cmd)}.`);

  const all = await db.votes();
  const sum = (k) => all.reduce((n, r) => n + r[k], 0);
  print(`Votes: ${sum('up')} up, ${sum('down')} down, on ${all.length} pages.`);
  for (const r of all.filter((x) => x.down).slice(0, 10)) print(`  ${clean(r.page)}  ${r.down} down, ${r.up} up`);
  const { total, list: notes, stuck } = await db.notes();
  print(`\nNew notes: ${total}${total > notes.length ? `, the first ${notes.length} are here` : ''}`);
  for (const g of grouped(notes, list())) {
    print(`\n${g.kind === 'request' ? 'MISSING PRINTER' : `WRONG on ${clean(g.page)}`}${g.notes.length > 1 ? `  (${g.notes.length} notes, probably the same)` : ''}${g.have.length ? `  (we have ${g.have.join(', ')})` : ''}`);
    for (const n of g.notes) print(`${n.id}  ${n.day}\n${clean(n.text).replace(/^/gm, '    ')}`);
  }
  if (stuck.length) print(`\nStopped half way while an issue was made: ${stuck.map((n) => n.id).join(' ')}\nLook on GitHub. If the issue is there, use "done". If not, use "back".`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
