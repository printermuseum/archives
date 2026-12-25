// The local page (tools/feedback-server.mjs): what it refuses, what it shows, and what its buttons do.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { feedbackServer } from '../feedback-server.mjs';
import { store } from '../lib/feedback.mjs';

const KEY = 'the-secret-of-this-start';

/** Starts a server on a free port with a database in memory, and stops it when the test ends. */
async function start(t, { send } = {}) {
  const db = new DatabaseSync(':memory:'); const sent = []; let asked = 0;
  db.exec(fs.readFileSync(new URL('../../feedback/schema.sql', import.meta.url), 'utf8'));
  const sql = async (text, params = []) => { asked++; return db.prepare(text).all(...params.map(String)).map((r) => ({ ...r })); };
  const box = store(sql, { send: send || (async (i) => { sent.push(i); return `https://github.com/printermuseum/archives/issues/${100 + sent.length}`; }) });
  const server = feedbackServer({ db: box, list: [{ key: 'q3d/two-up', names: ['Q3D Two Up'] }], key: KEY });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  t.after(() => { server.close(); server.closeAllConnections(); });
  const { port } = server.address(); const home = `http://127.0.0.1:${port}`;
  // node:http, because fetch does not let a test choose Host.
  const ask = (method, path, { headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers, agent: false }, (res) => { let s = ''; res.setEncoding('utf8'); res.on('data', (d) => { s += d; }); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: s })); });
    req.on('error', reject); req.end(body);
  });
  const post = (path, fields, headers = {}) => ask('POST', path, { headers: { origin: home, 'content-type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(fields).toString() });
  const note = (kind, text, page = '/') => Number(db.prepare("INSERT INTO notes (kind, page, text, day) VALUES (?, ?, ?, '2026-12-01')").run(kind, page, text).lastInsertRowid);
  const status = (id) => db.prepare('SELECT status FROM notes WHERE id = ?').get(id).status;
  return { db, sent, home, port, ask, post, note, status, asked: () => asked, look: () => ask('GET', `/?key=${KEY}`) };
}

test('wrong Host, wrong Origin or no secret: refused, and nothing happens', async (t) => {
  const s = await start(t); const id = s.note('request', 'Q3D Two Up'); const good = { key: KEY, id };
  const evil = [`evil.example:${s.port}`, 'evil.example', '127.0.0.1', `127.0.0.1:${s.port + 1}`, `127.0.0.1.evil.example:${s.port}`];
  for (const host of evil) {
    assert.equal((await s.ask('GET', `/?key=${KEY}`, { headers: { host } })).status, 403, host);
    assert.equal((await s.post('/done', good, { host, origin: `http://${host}` })).status, 403, host);
  }
  for (const origin of ['https://evil.example', 'null', `http://localhost:${s.port}`, `https://127.0.0.1:${s.port}`]) assert.equal((await s.post('/done', good, { origin })).status, 403, origin);
  const none = await s.ask('POST', '/done', { headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `key=${KEY}&id=${id}` });
  assert.equal(none.status, 403);
  for (const act of ['/draft', '/issue', '/done', '/spam', '/back']) for (const fields of [{ id }, { id, key: '' }, { id, key: `${KEY}x` }]) assert.equal((await s.post(act, fields)).status, 403, act);
  for (const p of ['/', '/?key=', '/?key=wrong']) { const r = await s.ask('GET', p); assert.equal(r.status, 403); assert.ok(!r.text.includes(KEY)); }
  assert.equal((await s.post('/done', good, { 'content-type': 'application/json' })).status, 400);
  assert.equal((await s.ask('GET', `/done?key=${KEY}&id=${id}`)).status, 404); // a link cannot press a button
  assert.equal(s.asked(), 0); // the database was never touched
  assert.equal(s.status(id), 'new');
  assert.equal(s.sent.length, 0);
});
test('the page also answers to localhost', async (t) => {
  const s = await start(t); const host = `localhost:${s.port}`; const id = s.note('request', 'x1');
  assert.equal((await s.ask('GET', `/?key=${KEY}`, { headers: { host } })).status, 200);
  assert.equal((await s.post('/done', { key: KEY, id }, { host, origin: `http://${host}` })).status, 303);
});
test('what visitors wrote stays text, and the page runs no scripts', async (t) => {
  const s = await start(t);
  s.note('request', '<script>alert(1)</script> "><img src=x onerror=alert(2)>\u202e'); s.note('wrong', 'year', '/a/"><b>/');
  s.db.prepare("INSERT INTO tally VALUES ('javascript:alert(3)', '2026-11', 0, 4)").run();
  const r = await s.look();
  assert.equal(r.status, 200);
  assert.ok(!/<script|<img|<b>|onerror=alert\(2\)>|href="javascript|\u202e/.test(r.text));
  assert.ok(r.text.includes('&lt;script&gt;'));
  assert.match(r.headers['content-security-policy'], /default-src 'none'/);
  assert.ok(!r.headers['content-security-policy'].includes('script-src'));
  assert.equal(r.headers['access-control-allow-origin'], undefined);
});
test('votes by page, notes in groups, and the printers we have', async (t) => {
  const s = await start(t);
  s.note('request', 'Q3D Two Up'); s.note('request', 'please add the q3d two up'); s.note('wrong', 'The year', '/q3d/two-up/');
  s.db.prepare("INSERT INTO tally VALUES ('/q3d/two-up/', '2026-11', 5, 2)").run();
  const { text } = await s.look();
  assert.match(text, /3 new notes/);
  assert.match(text, /2 notes, probably the same/);
  assert.match(text, /We have: <a href="https:\/\/printermuseum\.xyz\/q3d\/two-up\/"/);
  assert.match(text, /5 votes up and 2 votes down, on 1 page\./);
});
test('make an issue: the text comes first, and what is sent is what the owner left in the box', async (t) => {
  const s = await start(t); const a = s.note('request', 'Q3D Two Up'); const b = s.note('request', 'two up, mail jo@example.com');
  const both = [['key', KEY], ['id', a], ['id', b]];
  const draft = await s.post('/draft', both);
  assert.equal(draft.status, 200);
  assert.ok(draft.text.includes('[request] Q3D Two Up') && draft.text.includes('Label: request'));
  assert.ok(!draft.text.includes('jo@example.com'));
  assert.equal(s.sent.length, 0);
  assert.equal(s.status(a), 'new');
  assert.equal((await s.post('/issue', [...both, ['title', 'x'], ['body', '  ']])).status, 400); // never a text the owner did not see
  assert.equal(s.sent.length, 0);
  const done = await s.post('/issue', [...both, ['title', 'Q3D: Two Up'], ['body', 'My words.\r\nAll of them.']]);
  assert.equal(done.status, 303);
  assert.deepEqual(s.sent, [{ title: 'Q3D: Two Up', body: 'My words.\nAll of them.', labels: ['request'] }]);
  assert.equal(s.status(b), 'issue 101');
  assert.ok((await s.look()).text.includes('https://github.com/printermuseum/archives/issues/101'));
  await s.post('/issue', [...both, ['title', 'Again'], ['body', 'Again']]);
  assert.equal(s.sent.length, 1);
});
test('when GitHub says no, the owner keeps the text and the notes stay new', async (t) => {
  const s = await start(t, { send: async () => { throw new Error('gh is not signed in'); } }); const id = s.note('request', 'Q3D Two Up');
  const r = await s.post('/issue', { key: KEY, id, title: 'T', body: 'My own words' });
  assert.ok(r.text.includes('gh is not signed in') && r.text.includes('My own words'));
  assert.equal(s.status(id), 'new');
});
test('done, spam and undo', async (t) => {
  const s = await start(t); const a = s.note('request', 'one'); const b = s.note('request', 'two');
  await s.post('/done', { key: KEY, id: a }); await s.post('/spam', { key: KEY, id: b });
  assert.deepEqual([s.status(a), s.status(b)], ['done', 'spam']);
  assert.match((await s.look()).text, /1 note marked as spam/);
  await s.post('/back', { key: KEY, id: b });
  assert.equal(s.status(b), 'new');
  await s.post('/done', { key: KEY });
  assert.match((await s.look()).text, /Tick at least one note/);
});
test('a vote can never lead to an issue', async (t) => {
  const s = await start(t);
  for (let i = 0; i < 50; i++) s.db.prepare("INSERT INTO votes VALUES ('2026-12-01', '/a/', ?, -1)").run(`v${i}`);
  assert.ok(!(await s.look()).text.includes('Make an issue…</button>')); // only notes have that button
  for (const fields of [{ key: KEY }, { key: KEY, id: 1 }, { key: KEY, id: '/a/' }, { key: KEY, page: '/a/' }]) {
    await s.post('/draft', fields);
    await s.post('/issue', { ...fields, title: 'T', body: 'B' });
  }
  assert.equal(s.sent.length, 0);
});
