// Takes a vote or a note from printermuseum.xyz and stores it in D1. Nothing else: it never opens an issue, sends mail or
// shows what others wrote. tools/feedback.mjs reads the database. How it fits together: docs/feedback.md.
const PAGE = /^\/(?:[a-z0-9][a-z0-9.-]*\/){0,4}(?:404\.html)?$/;
export const LIMIT = { votes: 60, notes: 5, notesAll: 300, text: 1000 };
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** One visitor, one day. The address itself is never stored. IPv6: the first half, because the rest changes by itself. */
async function visitor(db, day, ip) {
  let row = await db.prepare('SELECT salt FROM salts WHERE day = ?').bind(day).first();
  if (!row) {
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)').bind(day, hex(crypto.getRandomValues(new Uint8Array(16)))),
      db.prepare('DELETE FROM salts WHERE day < ?').bind(day),
    ]);
    row = await db.prepare('SELECT salt FROM salts WHERE day = ?').bind(day).first();
  }
  const home = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${row.salt} ${home}`))).slice(0, 24);
}

export default {
  async fetch(req, env) {
    const cors = { 'access-control-allow-origin': env.SITE, 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
    const say = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST' || req.headers.get('origin') !== env.SITE) return say(403, { error: 'Only for the site itself.' });
    const raw = await req.text();
    let b;
    try { b = raw.length <= 6000 ? JSON.parse(raw) : null; } catch { b = null; }
    if (!b || typeof b.page !== 'string' || b.page.length > 120 || !PAGE.test(b.page)) return say(400, { error: 'Not understood.' });
    if (b.website) return say(200, { ok: true }); // a field people cannot see: only bots fill it in
    const day = new Date().toISOString().slice(0, 10);
    const who = await visitor(env.DB, day, req.headers.get('cf-connecting-ip') || '');
    const count = async (sql, ...v) => (await env.DB.prepare(sql).bind(...v).first()).n;

    const path = new URL(req.url).pathname;
    if (path === '/vote' && [-1, 0, 1].includes(b.vote)) {
      if (b.vote === 0) await env.DB.prepare('DELETE FROM votes WHERE page = ? AND day = ? AND who = ?').bind(b.page, day, who).run();
      else {
        if (await count('SELECT COUNT(*) AS n FROM votes WHERE day = ? AND who = ?', day, who) >= LIMIT.votes) return say(429, { error: 'That is a lot of votes for one day.' });
        await env.DB.prepare('INSERT INTO votes (page, day, who, vote) VALUES (?, ?, ?, ?) ON CONFLICT (page, day, who) DO UPDATE SET vote = excluded.vote').bind(b.page, day, who, b.vote).run();
      }
      return say(200, { ok: true });
    }
    if (path === '/note' && ['wrong', 'request'].includes(b.kind) && typeof b.text === 'string') {
      const text = b.text.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim();
      if (text.length < 2 || text.length > LIMIT.text) return say(400, { error: `Between 2 and ${LIMIT.text} letters, please.` });
      if (await count('SELECT COUNT(*) AS n FROM notes WHERE day = ? AND who = ?', day, who) >= LIMIT.notes) return say(429, { error: 'That is all we can take from you today.' });
      if (await count('SELECT COUNT(*) AS n FROM notes WHERE day = ?', day) >= LIMIT.notesAll) return say(429, { error: 'The box is full today.' });
      await env.DB.prepare('INSERT INTO notes (kind, page, text, day, who) VALUES (?, ?, ?, ?, ?)').bind(b.kind, b.page, text, day, who).run();
      return say(200, { ok: true });
    }
    return say(400, { error: 'Not understood.' });
  },
};
