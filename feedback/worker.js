// Takes a vote or a note from printermuseum.xyz and stores it in D1. Nothing else: it never opens an issue, sends mail or
// shows what others wrote. tools/feedback.mjs reads the database. How it fits together: docs/feedback.md.
import { LIMIT, KEEP_DAYS, PAGE, clean } from './rules.js';

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

/** IPv6: only the first half, because one home has all of the rest. "2001:db8::1" is written out before it is cut. */
function home(ip) {
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::').map((x) => (x ? x.split(':') : []));
  const all = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return all.slice(0, 4).map((x) => x.toLowerCase().replace(/^0+(?=.)/, '')).join(':');
}

/** A code for one visitor on one day. The address itself is never stored, and the day's salt is deleted the next day. */
async function visitor(db, day, ip) {
  const find = () => db.prepare('SELECT salt FROM salts WHERE day = ?').bind(day).first();
  let row = await find();
  if (!row) {
    // Two first visitors at once: one salt wins, and both read that one.
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)').bind(day, hex(crypto.getRandomValues(new Uint8Array(16)))),
      db.prepare('DELETE FROM salts WHERE day < ?').bind(day),
    ]);
    row = await find();
  }
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${row.salt} ${home(ip)}`))).slice(0, 24);
}

/** Counts this request, or says no. Each step checks and counts in one statement, so requests at the same moment cannot
 *  slip past a limit, and a refused visitor writes nothing. The row with an empty `who` is the total of the day. */
async function allowed(db, day, kind, who, mine, all) {
  const one = await db.prepare(`INSERT INTO counts (day, kind, who, n)
    SELECT ?, ?, ?, 1 WHERE COALESCE((SELECT c.n FROM counts c WHERE c.day = ? AND c.kind = ? AND c.who = ''), 0) < ?
    ON CONFLICT (day, kind, who) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n`).bind(day, kind, who, day, kind, all, mine).first();
  if (!one) return false;
  return Boolean(await db.prepare(`INSERT INTO counts (day, kind, who, n) VALUES (?, ?, '', 1)
    ON CONFLICT (day, kind, who) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n`).bind(day, kind, all).first());
}

/** The JSON that was sent, or null. Stops reading as soon as it is too long. */
async function sent(req) {
  if (!req.body) return null;
  const reader = req.body.getReader();
  const text = new TextDecoder();
  let raw = ''; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > LIMIT.body) { await reader.cancel(); return null; }
    raw += text.decode(value, { stream: true });
  }
  try { return JSON.parse(raw + text.decode()); } catch { return null; }
}

async function take(req, env) {
  const no = [400, { error: 'Not understood.' }];
  const full = [429, { error: 'That is all we can take today. Try again tomorrow.' }];
  const ok = [200, { ok: true }];
  const path = new URL(req.url).pathname;
  const b = await sent(req);
  if (!b || typeof b.page !== 'string' || b.page.length > 120 || !PAGE.test(b.page)) return no;
  if (b.website) return ok; // a field people cannot see: only bots fill it in
  const db = env.DB;
  const day = dayOf(Date.now());
  const ip = req.headers.get('cf-connecting-ip') || '';

  if (path === '/vote' && [-1, 0, 1].includes(b.vote)) {
    const who = await visitor(db, day, ip);
    if (!await allowed(db, day, 'vote', who, LIMIT.votes, LIMIT.votesAll)) return full;
    if (b.vote === 0) await db.prepare('DELETE FROM votes WHERE day = ? AND page = ? AND who = ?').bind(day, b.page, who).run();
    else await db.prepare('INSERT INTO votes (day, page, who, vote) VALUES (?, ?, ?, ?) ON CONFLICT (day, page, who) DO UPDATE SET vote = excluded.vote').bind(day, b.page, who, b.vote).run();
    return ok;
  }
  if (path === '/note' && ['wrong', 'request'].includes(b.kind) && typeof b.text === 'string') {
    const text = clean(b.text);
    if (text.length < 2 || text.length > LIMIT.text) return [400, { error: `Between 2 and ${LIMIT.text} letters, please.` }];
    if (!await allowed(db, day, 'note', await visitor(db, day, ip), LIMIT.notes, LIMIT.notesAll)) return full;
    await db.prepare('INSERT INTO notes (kind, page, text, day) VALUES (?, ?, ?, ?)').bind(b.kind, b.page, text, day).run();
    return ok;
  }
  return no;
}

export default {
  async fetch(req, env) {
    const cors = { 'access-control-allow-origin': env.SITE, 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' };
    const say = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (req.method === 'GET' && new URL(req.url).pathname === '/') { // to check a set-up: the Worker runs, and the tables exist
        await env.DB.prepare('SELECT (SELECT COUNT(*) FROM salts) AS a, (SELECT n FROM counts LIMIT 1) AS b, (SELECT up FROM tally LIMIT 1) AS c, (SELECT vote FROM votes LIMIT 1) AS d, (SELECT id FROM notes LIMIT 1) AS e').first();
        return say(200, { ok: true });
      }
      if (req.method !== 'POST' || req.headers.get('origin') !== env.SITE) return say(403, { error: 'Only for the site itself.' });
      return say(...await take(req, env));
    } catch (e) {
      // D1 is down, or a free limit of the day is used up. No second try: the first one may have been written after all.
      console.error(`feedback: ${e.message}`);
      return say(503, { error: 'That did not arrive. Try again later.' });
    }
  },

  /** Every night: add up the votes of past days by page and month, and forget who. If it fails, the next night does both. */
  async scheduled(event, env) {
    const now = event.scheduledTime ?? Date.now();
    const today = dayOf(now);
    const db = env.DB;
    await db.batch([ // one transaction: a vote is never counted twice, and never lost
      db.prepare(`INSERT INTO tally (page, month, up, down)
        SELECT page, substr(day, 1, 7), SUM(vote = 1), SUM(vote = -1) FROM votes WHERE day < ? GROUP BY page, substr(day, 1, 7)
        ON CONFLICT (page, month) DO UPDATE SET up = up + excluded.up, down = down + excluded.down`).bind(today),
      db.prepare('DELETE FROM votes WHERE day < ?').bind(today),
      db.prepare('DELETE FROM counts WHERE day < ?').bind(today),
      db.prepare('DELETE FROM salts WHERE day < ?').bind(today),
      db.prepare('DELETE FROM notes WHERE handled < ?').bind(dayOf(now - KEEP_DAYS * 864e5)),
    ]);
  },
};
