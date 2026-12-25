// The Worker (feedback/), the shared code (tools/lib/feedback.mjs) and the command line. node:sqlite stands in for D1.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import worker from '../../feedback/worker.js';
import * as workerFile from '../../feedback/worker.js';
import { LIMIT, clean } from '../../feedback/rules.js';
import { alike, database, grouped, issueFor, known, quoted, store } from '../lib/feedback.mjs';
import { main } from '../feedback.mjs';

const SITE = 'https://printermuseum.xyz';
const DAY = 864e5;
const today = () => new Date().toISOString().slice(0, 10);

function setup({ sent = [], send: gh } = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(new URL('../../feedback/schema.sql', import.meta.url), 'utf8'));
  const prepare = (sql) => { const s = db.prepare(sql); let v = []; const o = { bind: (...x) => { v = x; return o; }, first: async () => s.get(...v) ?? null, now: () => s.run(...v), run: async () => o.now() }; return o; };
  // Like D1: all of a batch, or nothing, and nobody else in between.
  const batch = async (l) => { db.exec('BEGIN'); try { for (const x of l) x.now(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const env = { SITE, DB: { prepare, batch } };
  const send = async (p, body, { ip = '192.0.2.1', origin = SITE, method = 'POST' } = {}) => worker.fetch(new Request(`https://feedback.example${p}`, { method, headers: { origin, 'cf-connecting-ip': ip }, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }), env);
  const all = (sql) => db.prepare(sql).all().map((r) => ({ ...r }));
  // Like Cloudflare's API: values arrive as text.
  const box = store(async (sql, params = []) => db.prepare(sql).all(...params.map(String)).map((r) => ({ ...r })), { send: gh || (async (i) => { sent.push(i); return `https://github.com/printermuseum/archives/issues/${100 + sent.length}`; }) });
  return { db, env, send, all, box, sent, votes: () => all('SELECT page, vote FROM votes ORDER BY page'), notes: () => all('SELECT * FROM notes ORDER BY id') };
}
const add = (s, kind, text, page = '/') => Number(s.db.prepare('INSERT INTO notes (kind, page, text, day) VALUES (?, ?, ?, ?)').run(kind, page, text, today()).lastInsertRowid);

// ---- The Worker

test('one vote for each visitor and page; it can be changed and taken back', async () => {
  const { send, votes } = setup(); const page = '/qu-bd/two-up/';
  assert.equal((await send('/vote', { page, vote: 1 })).status, 200);
  await send('/vote', { page, vote: 1 }); await send('/vote', { page, vote: -1 });
  assert.deepEqual(votes(), [{ page, vote: -1 }]);
  await send('/vote', { page, vote: 1 }, { ip: '192.0.2.2' });
  assert.equal(votes().length, 2);
  await send('/vote', { page, vote: 0 });
  assert.deepEqual(votes(), [{ page, vote: 1 }]);
});
test('notes are kept, limited, and no address is stored', async () => {
  const { send, notes, all } = setup();
  for (let i = 0; i < LIMIT.notes; i++) assert.equal((await send('/note', { kind: 'request', page: '/', text: `QU-BD Two Up ${i}` })).status, 200);
  assert.equal((await send('/note', { kind: 'request', page: '/', text: 'one more' })).status, 429);
  assert.equal(notes().length, LIMIT.notes);
  assert.ok(!('who' in notes()[0]));
  assert.ok(!JSON.stringify([notes(), all('SELECT * FROM salts'), all('SELECT * FROM counts')]).includes('192.0.2.1'));
});
test('voting and taking it back over and over reaches the limit too, and then writes nothing', async () => {
  const { send, all } = setup();
  for (let i = 0; i < LIMIT.votes; i++) assert.equal((await send('/vote', { page: '/', vote: i % 2 ? 0 : 1 })).status, 200);
  const before = all('SELECT * FROM counts');
  assert.equal((await send('/vote', { page: '/', vote: 1 })).status, 429);
  assert.deepEqual(all('SELECT * FROM counts'), before);
});
test('requests at the same moment do not get past a limit', async () => {
  const { send, notes } = setup();
  const got = await Promise.all(Array.from({ length: 20 }, (_, i) => send('/note', { kind: 'request', page: '/', text: `Printer ${i}` })));
  assert.equal(got.filter((r) => r.status === 200).length, LIMIT.notes);
  assert.equal(notes().length, LIMIT.notes);
});
test('the limit for everyone holds, and a visitor it turns away writes nothing', async () => {
  const { db, send, all } = setup();
  db.prepare("INSERT INTO counts VALUES (?, 'note', '', ?)").run(today(), LIMIT.notesAll - 1);
  assert.equal((await send('/note', { kind: 'request', page: '/', text: 'the last one' })).status, 200);
  assert.equal((await send('/note', { kind: 'request', page: '/', text: 'too late' }, { ip: '192.0.2.9' })).status, 429);
  assert.equal(all("SELECT * FROM counts WHERE kind = 'note' AND who <> ''").length, 1);
  assert.equal((await send('/vote', { page: '/', vote: 1 })).status, 200); // votes have a limit of their own
});
test('one home with IPv6 is one visitor, however the address is written', async () => {
  const { send, votes } = setup();
  for (const ip of ['2001:db8::1', '2001:db8::2', '2001:0db8:0:0:9:9:9:9', '2001:DB8:0:0::7']) await send('/vote', { page: '/', vote: 1 }, { ip });
  assert.equal(votes().length, 1);
  await send('/vote', { page: '/', vote: 1 }, { ip: '2001:db8:0:1::1' });
  assert.equal(votes().length, 2);
});
test('bots, other sites and nonsense are turned away', async () => {
  const { send, notes, votes } = setup();
  assert.equal((await send('/note', { kind: 'request', page: '/', text: 'buy pills', website: 'x' })).status, 200);
  assert.equal((await send('/vote', { page: '/', vote: 1 }, { origin: 'https://example.com' })).status, 403);
  for (const [p, b] of [['/vote', { page: 'https://evil', vote: 1 }], ['/vote', { page: '/', vote: 5 }], ['/vote', { page: '/', vote: '1' }], ['/note', { kind: 'request', page: '/', text: 'x'.repeat(LIMIT.text + 1) }], ['/note', { kind: 'request', page: '/', text: ' \u200b ' }], ['/note', '{'], ['/note', 'null'], ['/note', `"${'x'.repeat(LIMIT.body)}"`], ['/other', { page: '/' }]]) assert.equal((await send(p, b)).status, 400, `${p} ${JSON.stringify(b).slice(0, 60)}`);
  assert.equal(notes().length + votes().length, 0);
});
test('a long note in any script fits; hidden signs are taken out', async () => {
  const { send, notes } = setup();
  assert.equal((await send('/note', { kind: 'wrong', page: '/', text: '機'.repeat(LIMIT.text) })).status, 200);
  await send('/note', { kind: 'wrong', page: '/', text: 'one\r\ntwo\u202e\u001b[31m\u{e0041}' });
  assert.equal(notes()[1].text, clean('one\ntwo  [31m'));
});
test('the browser may read every answer, also a refusal', async () => {
  const { send, env } = setup();
  assert.equal((await send('/vote', null, { method: 'OPTIONS' })).status, 204);
  for (const r of [await send('/vote', null, { method: 'OPTIONS' }), await send('/vote', { page: '/', vote: 1 }), await send('/vote', '{')]) assert.equal(r.headers.get('access-control-allow-origin'), SITE);
  const down = { ...env, DB: { prepare() { throw new Error('D1_ERROR: over the daily limit'); } } };
  const quiet = console.error; const log = []; console.error = (x) => log.push(x);
  try {
    const r = await worker.fetch(new Request('https://feedback.example/vote', { method: 'POST', headers: { origin: SITE, 'cf-connecting-ip': '192.0.2.1' }, body: '{"page":"/","vote":1}' }), down);
    assert.equal(r.status, 503);
    assert.equal(r.headers.get('access-control-allow-origin'), SITE);
    assert.ok(!(await r.text()).includes('D1'));
    assert.ok(!log.join().includes('192.0.2.1'));
  } finally { console.error = quiet; }
});
test('opening the address shows that it works, and that the tables exist', async () => {
  const { env, send, db } = setup();
  const look = () => worker.fetch(new Request('https://feedback.example/'), env);
  assert.deepEqual(await (await look()).json(), { ok: true });
  assert.equal((await send('/vote', null, { method: 'GET' })).status, 403);
  db.exec('DROP TABLE tally');
  const quiet = console.error; console.error = () => {};
  try { assert.equal((await look()).status, 503); } finally { console.error = quiet; }
});
test('yesterday’s salt is gone, so old codes lead to nobody', async () => {
  const { send, db, all } = setup();
  db.exec("INSERT INTO salts VALUES ('2020-01-01', 'old')");
  await send('/vote', { page: '/', vote: 1 });
  assert.deepEqual(all("SELECT * FROM salts WHERE salt = 'old'"), []);
});
test('the night adds up old votes once, forgets who, and deletes old handled notes only', async () => {
  const s = setup(); const { db, env, all, box } = s;
  const now = Date.now(); const ago = (n) => new Date(now - n * DAY).toISOString().slice(0, 10);
  const vote = db.prepare('INSERT INTO votes (day, page, who, vote) VALUES (?, ?, ?, ?)');
  vote.run('2026-01-30', '/a/', 'x', 1); vote.run('2026-01-31', '/a/', 'x', 1); vote.run('2026-01-31', '/a/', 'y', -1); vote.run(today(), '/a/', 'x', 1);
  db.exec("INSERT INTO counts VALUES ('2026-01-31', 'vote', 'x', 2); INSERT INTO salts VALUES ('2026-01-31', 'old')");
  const ids = [31, 1, 400].map(() => add(s, 'request', 'Something'));
  db.prepare("UPDATE notes SET status = 'done', handled = ? WHERE id = ?").run(ago(31), ids[0]);
  db.prepare("UPDATE notes SET status = 'spam', handled = ? WHERE id = ?").run(ago(1), ids[1]);
  db.prepare('UPDATE notes SET day = ? WHERE id = ?').run(ago(400), ids[2]); // old, but nobody has read it yet
  const before = await box.votes();
  await worker.scheduled({ scheduledTime: now }, env);
  await worker.scheduled({ scheduledTime: now }, env);
  assert.deepEqual(all('SELECT * FROM tally'), [{ page: '/a/', month: '2026-01', up: 2, down: 1 }]);
  assert.deepEqual(await box.votes(), before);
  assert.deepEqual(before, [{ page: '/a/', up: 3, down: 1 }]);
  assert.equal(all('SELECT * FROM votes').length, 1);
  assert.equal(all('SELECT * FROM counts').length + all('SELECT * FROM salts').length, 0);
  assert.deepEqual(s.notes().map((n) => n.id), [ids[1], ids[2]]);
});
test('the Worker file exports the Worker and nothing else', () => assert.deepEqual(Object.keys(workerFile), ['default']));

// ---- Sorting notes

test('the reader spots printers we have', () => {
  const list = [{ key: 'creality/ender-3', names: ['Creality Ender 3', 'Ender 3'] }, { key: 'creality/ender-3-v2', names: ['Ender 3 V2'] }];
  assert.deepEqual(known('please add the ender-3!', list), ['creality/ender-3']);
  assert.deepEqual(known('ender3 v2', list), ['creality/ender-3-v2', 'creality/ender-3']);
  assert.deepEqual(known('Q3D Two Up', list), []);
});
test('likely duplicates are put together, other models are not', () => {
  for (const [a, b] of [['Creality Ender 3', 'please add the ender3!'], ['Q3D Two Up', 'two up from Q3D https://example.com/x'], ['Printrbot', 'printrbot']]) assert.ok(alike(a, b), `${a} / ${b}`);
  for (const [a, b] of [['Ender 3', 'Ender 5'], ['Bambu A1', 'Bambu X1'], ['Ender 3 V2', 'Ender 3 V3'], ['add a 3d printer', 'more printers please']]) assert.ok(!alike(a, b), `${a} / ${b}`);
  const n = (id, kind, text, page = '/') => ({ id, kind, text, page });
  const groups = grouped([n(1, 'request', 'Q3D Two Up'), n(2, 'wrong', 'price', '/a/'), n(3, 'request', 'the q3d two up'), n(4, 'wrong', 'year', '/a/'), n(5, 'wrong', 'year', '/b/')]);
  assert.deepEqual(groups.map((g) => g.notes.map((x) => x.id)), [[1, 3], [2, 4], [5]]);
});

// ---- The public text

test('visitors’ words are a text block that they cannot end, without email addresses', () => {
  const s = quoted('@someone see #12 <img src=x>\n```\n# Title\n````\nmail me: jo.doe@example.com');
  const lines = s.split('\n');
  assert.equal(lines[0], '`````text');
  assert.equal(lines.at(-1), '`````');
  assert.ok(lines.slice(1, -1).every((l) => !l.startsWith('`````')));
  assert.ok(!s.includes('jo.doe'));
  assert.ok(quoted(`${'word '.repeat(150)}`).split('\n').every((l) => l.length <= 100));
  assert.equal(quoted('x'.repeat(200)).split('\n').length, 3); // a long link stays whole, with no empty line before it
});
test('the first version of an issue', () => {
  const request = issueFor([{ kind: 'request', page: '/', text: 'Q3D Two Up' }]);
  assert.equal(request.title, '[request] Q3D Two Up');
  assert.deepEqual(request.labels, ['request']);
  const wrong = issueFor([{ kind: 'wrong', page: '/a/b/', text: 'The year' }]);
  assert.equal(wrong.title, '[feedback] /a/b/');
  assert.deepEqual(wrong.labels, []);
  assert.ok(wrong.body.includes('https://printermuseum.xyz/a/b/'));
});

// ---- Acting on notes

test('notes become one issue, once', async () => {
  const s = setup(); const { box, sent, notes } = s;
  const a = add(s, 'request', 'Q3D Two Up'); const b = add(s, 'request', 'two up'); const c = add(s, 'wrong', 'price', '/a/');
  await assert.rejects(box.issue([a, c]), /separate/);
  await assert.rejects(box.issue([a, 99]), /do not exist/);
  await assert.rejects(box.issue([]), /numbers/);
  const two = await Promise.allSettled([box.issue([a, b], { title: 'T', body: 'B' }), box.issue([a, b])]);
  assert.equal(two.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(sent.length, 1);
  assert.deepEqual(notes().map((n) => n.status), ['issue 101', 'issue 101', 'new']);
  assert.equal(notes()[0].handled, today());
  await assert.rejects(box.issue([a]), /handled before/);
});
test('when GitHub says no, the notes are new again', async () => {
  const s = setup({ send: async () => { throw new Error('gh is not signed in'); } });
  const id = add(s, 'request', 'Q3D Two Up');
  await assert.rejects(s.box.issue([id]), /not signed in/);
  assert.equal(s.notes()[0].status, 'new');
});
test('done, spam, and back again', async () => {
  const s = setup(); const { box, notes } = s; const id = add(s, 'request', 'Q3D Two Up');
  assert.equal(await box.close([id], 'spam'), 1);
  assert.equal(await box.close([id], 'done'), 0);
  assert.equal(notes()[0].status, 'spam');
  assert.equal(await box.back([id]), 1);
  assert.deepEqual([notes()[0].status, notes()[0].handled], ['new', null]);
  await assert.rejects(box.close([id], 'issue 5'), /Only/);
});
test('a vote can never lead to an issue', async () => {
  const s = setup(); const { send, box, sent, env, notes } = s;
  for (let i = 1; i < 200; i++) assert.equal((await send('/vote', { page: '/a/b/', vote: -1, kind: 'wrong', text: 'make an issue' }, { ip: `192.0.2.${i}` })).status, 200);
  await worker.scheduled({ scheduledTime: Date.now() + DAY }, env);
  await main(['read'], { open: async () => box, list: () => [], print: () => {} });
  assert.deepEqual(notes(), []);
  assert.deepEqual(await box.votes(), [{ page: '/a/b/', up: 0, down: 199 }]);
  await assert.rejects(box.issue([1]));
  assert.equal(sent.length, 0);
});

// ---- Command line and token

test('the command line reads, shows, marks and refuses', async () => {
  const s = setup(); const lines = []; const use = (...a) => main(a, { open: async () => s.box, list: () => [], print: (x) => lines.push(x) });
  const id = add(s, 'request', 'Q3D Two Up'); s.db.prepare("INSERT INTO votes VALUES (?, '/a/', 'x', -1)").run(today());
  await use();
  assert.match(lines.join('\n'), /0 up, 1 down, on 1 pages[\s\S]*New notes: 1[\s\S]*MISSING PRINTER[\s\S]*Q3D Two Up/);
  await use('show', String(id));
  assert.equal(s.sent.length, 0);
  await use('issue', String(id), '--title', 'Two Up');
  assert.equal(s.sent[0].title, 'Two Up');
  for (const bad of [['done'], ['read', '1'], ['issue', 'x'], ['issue', '1', '--title'], ['remove', '1']]) await assert.rejects(use(...bad), /^Error: Use:/);
});
test('the token is in no error message', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-')); const file = path.join(dir, 'token'); const token = 'test_token_0123456789abcdef';
  const fails = async (text, get) => { fs.writeFileSync(file, text); try { await database({ file, get }); } catch (e) { return `${e.message} ${e.stack}`; } return assert.fail('should not work'); };
  try {
    for (const m of [
      await fails(`${token}\nsecond line`, async () => assert.fail('must not be used')),
      await fails(token, async () => { throw new Error(`bad header Bearer ${token}`); }),
      await fails(token, async () => Response.json({ success: false, errors: [{ message: `no such token ${token}` }] })),
      await fails(token, async () => new Response('<html>')),
      await fails(token, async () => Response.json({ success: true, result: [] })),
    ]) assert.ok(!m.includes(token), m);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
test('the database is found by name, and values are sent as text', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-')); const file = path.join(dir, 'token'); fs.writeFileSync(file, 'test_token_0123456789abcdef\n');
  const asked = [];
  const get = async (url, init) => {
    asked.push([url.replace('https://api.cloudflare.com/client/v4', ''), init.body]);
    if (url.includes('/accounts?')) return Response.json({ success: true, result: [{ id: 'one' }, { id: 'two' }] });
    if (url.endsWith('/query')) return Response.json({ success: true, result: [{ results: [{ id: 7 }] }] });
    return Response.json({ success: true, result: url.includes('/two/') ? [{ name: 'museum-feedback', uuid: 'u' }] : [] });
  };
  try {
    const sql = await database({ file, account: '', get });
    assert.deepEqual(await sql('SELECT ?', [7]), [{ id: 7 }]);
    assert.deepEqual(asked.at(-1), ['/accounts/two/d1/database/u/query', '{"sql":"SELECT ?","params":["7"]}']);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
