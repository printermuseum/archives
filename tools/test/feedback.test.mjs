import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { LIMIT } from '../../feedback/worker.js';
import { known, quoted, issueFor } from '../feedback.mjs';

const SITE = 'https://printermuseum.xyz';
function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(new URL('../../feedback/schema.sql', import.meta.url), 'utf8'));
  const prepare = (sql) => { const s = db.prepare(sql); let v = []; const o = { bind: (...x) => { v = x; return o; }, first: async () => s.get(...v) ?? null, run: async () => s.run(...v) }; return o; };
  const env = { SITE, DB: { prepare, batch: async (l) => { for (const x of l) await x.run(); } } };
  const send = async (path, body, { ip = '192.0.2.1', origin = SITE, method = 'POST' } = {}) => worker.fetch(new Request(`https://feedback.example${path}`, { method, headers: { origin, 'cf-connecting-ip': ip }, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }), env);
  return { db, send, votes: () => db.prepare('SELECT page, vote FROM votes ORDER BY page').all().map((r) => ({ ...r })), notes: () => db.prepare('SELECT * FROM notes').all() };
}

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
  const { send, notes, db } = setup();
  for (let i = 0; i < LIMIT.notes; i++) assert.equal((await send('/note', { kind: 'request', page: '/', text: `QU-BD Two Up ${i}` })).status, 200);
  assert.equal((await send('/note', { kind: 'request', page: '/', text: 'one more' })).status, 429);
  assert.equal(notes().length, LIMIT.notes);
  assert.ok(!JSON.stringify([notes(), db.prepare('SELECT * FROM salts').all()]).includes('192.0.2.1'));
});
test('bots, other sites and nonsense are turned away', async () => {
  const { send, notes, votes } = setup();
  assert.equal((await send('/note', { kind: 'request', page: '/', text: 'buy pills', website: 'x' })).status, 200);
  assert.equal((await send('/vote', { page: '/', vote: 1 }, { origin: 'https://example.com' })).status, 403);
  for (const [p, b] of [['/vote', { page: 'https://evil', vote: 1 }], ['/vote', { page: '/', vote: 5 }], ['/note', { kind: 'request', page: '/', text: 'x'.repeat(1001) }], ['/note', '{'], ['/other', { page: '/' }]]) assert.equal((await send(p, b)).status, 400);
  assert.equal(notes().length + votes().length, 0);
});
test('yesterday’s salt is gone, so old codes lead to nobody', async () => {
  const { send, db } = setup();
  db.exec("INSERT INTO salts VALUES ('2020-01-01', 'old')");
  await send('/vote', { page: '/', vote: 1 });
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM salts WHERE salt = 'old'").get().n, 0);
});
test('the reader spots printers we have and makes visitors’ words harmless', () => {
  const list = [{ key: 'creality/ender-3', names: ['Creality Ender 3', 'Ender 3'] }];
  assert.deepEqual(known('please add the ender-3!', list), ['creality/ender-3']);
  assert.deepEqual(known('Q3D Two Up', list), []);
  assert.ok(!/@someone|#12|<img/.test(quoted('@someone see #12 <img src=x>')));
  assert.equal(issueFor([{ kind: 'request', page: '/', text: 'Q3D Two Up' }]).title, '[request] Q3D Two Up');
});
