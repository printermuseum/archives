#!/usr/bin/env node
// A small page on your own machine: votes by page, new notes, and buttons to act on them.
//   node tools/feedback-server.mjs [--port 18795]      then open the address it prints; Ctrl+C stops it
// It listens on 127.0.0.1 only. The page works without scripts, so nothing a visitor wrote can ever run in it.
// The Cloudflare token never leaves tools/lib/feedback.mjs. Set-up and safety: docs/feedback.md.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PAGE, clean } from '../feedback/rules.js';
import { REPO, SITE, database, grouped, machines, store } from './lib/feedback.mjs';

const STATIC = path.resolve(import.meta.dirname, '..', 'site', 'static');
const FILES = { '/site.css': 'text/css; charset=utf-8', '/archivo.woff2': 'font/woff2', '/icon.svg': 'image/svg+xml' };
const CSS = `main{max-width:64rem}main>section{margin-top:2.25rem}
.group{border-top:4px solid var(--ink);padding:1rem 0 1.5rem}.group h3 small{color:var(--soft);font-weight:400}
.one{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.2rem .8rem;margin:.9rem 0}.one input{width:1.1rem;height:1.1rem;margin:.3rem 0 0}
.one pre,.text{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere;margin:0}
.acts button,.tell button{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:3px;padding:.4rem .9rem}.acts button:hover{border-color:var(--tape)}
.acts button.first{background:var(--tape);border-color:var(--tape);color:#fff}.acts button.first:hover{background:var(--tape-deep)}
.tell{border-left:6px solid var(--tape);padding:.2rem 0 .2rem 1rem;margin:0 0 1.5rem}.tell.bad{border-color:var(--kapton)}
.edit label{display:block;margin:1rem 0;font-weight:600}.edit input,.edit textarea{display:block;width:100%;margin-top:.3rem;font:400 1rem/1.5 ui-monospace,monospace;color:inherit;border:1px solid var(--line);border-radius:3px;padding:.5rem .7rem}
td.n,th.n{text-align:right}.group .mark{white-space:normal}`;
const HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  // Not "no-referrer": with that, browsers send "Origin: null" with our own buttons.
  'referrer-policy': 'same-origin',
  'content-security-policy': "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const MAX = { body: 65536, title: 200, text: 20000 };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const words = (s) => esc(clean(s)); // everything a visitor wrote goes through here
const out = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
const pageLink = (p) => (PAGE.test(p) ? out(SITE + p, esc(p)) : words(p));
const count = (n, one) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;
const same = (a, b) => { const h = (x) => crypto.createHash('sha256').update(String(x ?? '')).digest(); return crypto.timingSafeEqual(h(a), h(b)); };

const frame = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/box.css"></head>
<body><header class="bar"><span class="name">Printer Museum <span>Votes and notes</span></span></header><main>${body}</main></body></html>`;

/** The server, not started yet. `db` is a store() from lib/feedback.mjs, `list` the printers we have, `key` this start's secret. */
export function feedbackServer({ db, list, key }) {
  let tell = null; // what the last button did, shown once: { text, url, undo, bad }
  const hidden = (ids = []) => `<input type="hidden" name="key" value="${esc(key)}">${ids.map((n) => `<input type="hidden" name="id" value="${Number(n)}">`).join('')}`;
  const told = (t) => (t ? `<div class="tell${t.bad ? ' bad' : ''}" role="status"><p>${words(t.text)}${t.url ? ` ${out(t.url, esc(t.url))}` : ''}</p>${t.undo ? `<form method="post" action="/back">${hidden(t.undo)}<button>Undo</button></form>` : ''}</div>` : '');

  const noteRow = (n, on) => `<div class="one"><input type="checkbox" name="id" value="${Number(n.id)}" id="n${Number(n.id)}"${on ? ' checked' : ''}><label for="n${Number(n.id)}"><span class="quiet">${Number(n.id)}, ${words(n.day)}, sent from ${words(n.page)}</span><pre>${words(n.text)}</pre></label></div>`;
  const group = (g) => `<form class="group" method="post" action="/draft">${hidden()}
<h3>${g.kind === 'request' ? 'Missing printer' : `Wrong or missing on ${pageLink(g.page)}`}${g.notes.length > 1 ? ` <small>${g.notes.length} notes, probably the same. Take the tick off any that are not.</small>` : ''}</h3>
${g.have.length ? `<p class="mark">We have: ${g.have.map((k) => out(`${SITE}/${k}/`, esc(k))).join(', ')}. Check that it is the same model.</p>` : ''}
${g.notes.map((n) => noteRow(n, true)).join('')}
<div class="acts"><button class="first" formaction="/draft">Make an issue…</button><button formaction="/done">Done</button><button formaction="/spam">Spam</button></div></form>`;

  async function home() {
    const [votes, { total, list: notes, stuck }] = await Promise.all([db.votes(), db.notes()]);
    const t = tell; tell = null;
    const groups = grouped(notes, list);
    const sum = (k) => votes.reduce((n, r) => n + r[k], 0);
    return frame('Votes and notes', `${told(t)}
<section><h1>${count(total, 'new note')}</h1><p class="quiet">Notes are private, and an issue is public. “Make an issue” shows you the text first.${total > notes.length ? ` These are the first ${notes.length}.` : ''}</p>
${stuck.length ? `<form class="group" method="post" action="/back">${hidden()}<h3>Stopped half way</h3><p>An issue was being made of these. ${out(`https://github.com/${REPO}/issues`, 'Look on GitHub')}. If the issue is there, press Done. If not, press Make new again.</p>${stuck.map((n) => noteRow(n, false)).join('')}<div class="acts"><button formaction="/done">Done</button><button formaction="/back">Make new again</button></div></form>` : ''}
${groups.map(group).join('\n')}</section>
<section><h2>Votes</h2><p>${count(sum('up'), 'vote')} up and ${count(sum('down'), 'vote')} down, on ${count(votes.length, 'page')}. Votes are only counted.</p>
${votes.length ? `<div class="scroll"><table><thead><tr><th>Page</th><th class="n">Down</th><th class="n">Up</th></tr></thead><tbody>${votes.slice(0, 200).map((r) => `<tr><td>${pageLink(r.page)}</td><td class="n">${Number(r.down)}</td><td class="n">${Number(r.up)}</td></tr>`).join('')}</tbody></table></div>${votes.length > 200 ? '<p class="quiet">The 200 pages with the most votes down.</p>' : ''}` : ''}</section>`);
  }

  const edit = (ids, issue, wrong) => frame('Make an issue', `${told(wrong ? { text: wrong, bad: true } : null)}
<h1>Make a public issue</h1><p>This is exactly what everyone will see at ${esc(REPO)}. Change what you like. Take out names and anything private.</p>
<form class="edit" method="post" action="/issue">${hidden(ids)}
<label>Title<input name="title" value="${esc(issue.title)}" maxlength="${MAX.title}" required></label>
<label>Text<textarea name="body" rows="18" maxlength="${MAX.text}" required>
${esc(issue.body)}</textarea></label>
<p class="quiet">${issue.labels.length ? `Label: ${esc(issue.labels.join(', '))}. ` : ''}Notes: ${ids.join(', ')}. ${out(`https://github.com/${REPO}/issues`, 'Is there an issue already?')}</p>
<div class="acts"><button class="first">Put it on GitHub</button> <a href="/?key=${encodeURIComponent(key)}">Back, change nothing</a></div></form>`);

  async function form(req) {
    if (!/^application\/x-www-form-urlencoded\b/i.test(req.headers['content-type'] || '')) return null;
    const parts = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > MAX.body) return null; parts.push(c); }
    return new URLSearchParams(Buffer.concat(parts).toString('utf8'));
  }

  async function answer(req, reply) {
    const port = server.address().port;
    const host = req.headers.host;
    // Another name for this address means a web page is trying to reach us through its own domain.
    if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return reply(403, 'Open the address that the program printed.');
    const url = new URL(req.url, `http://${host}`);
    if (req.method === 'GET') {
      if (FILES[url.pathname]) return reply(200, fs.readFileSync(path.join(STATIC, url.pathname.slice(1))), FILES[url.pathname]);
      if (url.pathname === '/box.css') return reply(200, CSS, 'text/css; charset=utf-8');
      if (url.pathname !== '/') return reply(404, 'There is no page here.');
      if (!same(url.searchParams.get('key'), key)) return reply(403, 'Open the address that the program printed. It changes at every start.');
      return reply(200, await home(), 'text/html; charset=utf-8');
    }
    if (req.method !== 'POST') return reply(405, 'Not possible.');
    if (req.headers.origin !== `http://${host}`) return reply(403, 'Only for the buttons on our own page.');
    const f = await form(req);
    if (!f) return reply(400, 'Not understood.');
    if (!same(f.get('key'), key)) return reply(403, 'This page is from an earlier start. Open the address that the program printed.');

    const act = url.pathname;
    const ids = f.getAll('id').map(Number);
    const html = (status, s) => reply(status, s, 'text/html; charset=utf-8');
    const back = (t) => { tell = t; return reply(303, '', 'text/plain', { location: `/?key=${encodeURIComponent(key)}` }); };
    if (!['/draft', '/issue', '/done', '/spam', '/back'].includes(act)) return reply(404, 'There is no page here.');
    try {
      if (!ids.length) throw new Error('Tick at least one note.');
      if (act === '/draft') return html(200, edit(ids, await db.draft(ids)));
      if (act === '/issue') {
        const title = clean(f.get('title') || '').replace(/\s+/g, ' ');
        const body = (f.get('body') || '').replace(/\r\n?/g, '\n');
        const labels = (await db.draft(ids)).labels;
        const again = (why) => html(400, edit(ids, { title, body, labels }, why));
        if (!title || !body.trim() || title.length > MAX.title || body.length > MAX.text) return again('An issue needs a title and a text, and they must not be too long.');
        try { return back({ text: 'The issue is on GitHub:', url: await db.issue(ids, { title, body }) }); } catch (e) { return again(e.message); }
      }
      if (act === '/back') return back({ text: `${count(await db.back(ids), 'note')} new again.` });
      const how = act.slice(1);
      return back({ text: `${count(await db.close(ids, how), 'note')} marked as ${how}.`, undo: ids });
    } catch (e) { return back({ text: e.message, bad: true }); }
  }

  const server = http.createServer((req, res) => {
    const reply = (status, body, type = 'text/plain; charset=utf-8', more = {}) => {
      if (!req.complete) more = { ...more, connection: 'close' }; // refused before all of it was read
      res.writeHead(status, { ...HEADERS, 'content-type': type, ...more }).end(body);
    };
    answer(req, reply).catch((e) => {
      console.error(e.message);
      if (!res.headersSent) reply(502, `That did not work. ${e.message}\nReload the page to try again.`);
      else res.destroy();
    });
  });
  return server;
}

async function main(args) {
  const at = args.indexOf('--port');
  const port = at < 0 ? 18795 : Number(args[at + 1]);
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || args.length !== (at < 0 ? 0 : 2)) throw new Error('Use: feedback-server.mjs [--port 18795]');
  const key = crypto.randomBytes(24).toString('base64url');
  const server = feedbackServer({ db: store(await database()), list: machines(), key });
  await new Promise((resolve, reject) => {
    server.once('error', (e) => reject(e.code === 'EADDRINUSE' ? new Error(`Port ${port} is taken. Is it running already? Otherwise add --port ${port + 1}`) : e));
    server.listen(port, '127.0.0.1', resolve);
  });
  console.log(`Open http://127.0.0.1:${port}/?key=${key}\nKeep this address to yourself. Ctrl+C stops the server.`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
