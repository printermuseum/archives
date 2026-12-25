// What tools/feedback.mjs (command line) and tools/feedback-server.mjs (local page) share: read votes and notes, sort them,
// and act on notes. Votes are only counted: nothing here makes an issue from a vote. How it fits together: docs/feedback.md.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import YAML from 'yaml';
import { clean } from '../../feedback/rules.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const REPO = 'printermuseum/archives';
export const SITE = 'https://printermuseum.xyz';
/** D1 takes 100 values in one query. */
export const MOST = 90;
const SHOWN = 500;

// ---- Reading a visitor's words

/** Small letters and numbers, with a gap between the two, so "Ender-3" and "ender3" are the same. */
const plain = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/([a-z])(?=\d)|(\d)(?=[a-z])/g, '$1$2 ').trim();

/** Printers we already have whose name is in the text, longest name first, so a request for one of them is seen at once. */
export function known(text, machines) {
  const t = ` ${plain(text)} `;
  const hits = [];
  for (const m of machines) {
    const found = m.names.map(plain).filter((n) => n.length > 3 && t.includes(` ${n} `)).map((n) => n.length);
    if (found.length) hits.push([Math.max(...found), m.key]);
  }
  return hits.sort((a, b) => b[0] - a[0]).map((h) => h[1]);
}

const FILLER = new Set('a an the and or of for from in on is it its to by with my me i you we have has can could would like love please add missing need want see this that there not here printer printers model maker hi hello thanks thank'.split(' '));
function words(text) {
  // Short codes stay whole (A1 is not X1), but "ender3" becomes "ender 3".
  const t = String(text).toLowerCase().replace(/https?:\/\/\S+/g, ' ').replace(/\b3-?d\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/([a-z]{3,})(?=\d)/g, '$1 ');
  return new Set(t.split(' ').filter((w) => w && !FILLER.has(w)));
}
/** Two requests that are probably for one printer: most words of the shorter one are in the other, numbers included. */
export function alike(a, b) {
  const x = words(a); const y = words(b);
  const small = Math.min(x.size, y.size);
  if (!small) return false;
  const same = [...x].filter((w) => y.has(w)).length;
  return (same >= 2 || (x.size === y.size && same === small)) && same / small >= 0.75;
}

/** Notes that belong together: mistakes on one page, and requests that sound alike. A person still decides. */
export function grouped(notes, machines = []) {
  const groups = [];
  for (const n of notes) {
    const g = groups.find((x) => x.kind === n.kind && (n.kind === 'wrong' ? x.page === n.page : x.notes.some((o) => alike(o.text, n.text))));
    if (g) g.notes.push(n);
    else groups.push({ kind: n.kind, page: n.page, notes: [n] });
  }
  for (const g of groups) g.have = g.kind === 'request' ? [...new Set(g.notes.flatMap((n) => known(n.text, machines)))].slice(0, 4) : [];
  return groups;
}

export function machines(root = ROOT) {
  const out = [];
  const brands = path.join(root, 'brands');
  for (const b of fs.readdirSync(brands)) {
    const about = path.join(brands, b, 'brand.yaml');
    if (!fs.existsSync(about)) continue;
    const brand = YAML.parse(fs.readFileSync(about, 'utf8')).name;
    for (const m of fs.readdirSync(path.join(brands, b))) {
      const f = path.join(brands, b, m, 'machine.yaml');
      if (!fs.existsSync(f)) continue;
      const d = YAML.parse(fs.readFileSync(f, 'utf8'));
      out.push({ key: `${b}/${m}`, names: [`${brand} ${d.name}`, d.name, ...(d.aliases || [])] });
    }
  }
  return out;
}

// ---- The public text

const EMAIL = /[^\s@<>()"']+@[^\s@<>()"']+\.[a-z]{2,}/gi;
const wrap = (line) => line.split(' ').reduce((all, w) => { if (all.at(-1) && all.at(-1).length + w.length > 99) all.push(w); else all[all.length - 1] += `${all.at(-1) ? ' ' : ''}${w}`; return all; }, ['']).join('\n');

/** A visitor's words as a plain text block: GitHub makes no @mentions, links, pictures or HTML of it. The fence is longer
 *  than any row of ` in the text, so the text cannot end the block. */
export function quoted(s) {
  const text = clean(s).replace(EMAIL, '[email address removed]').split('\n').map(wrap).join('\n');
  const fence = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1)));
  return `${fence}text\n${text}\n${fence}`;
}
/** A first version of the issue. The owner can change it before it is sent. */
export function issueFor(notes, title) {
  const request = notes[0].kind === 'request';
  const first = clean(notes[0].text).replace(EMAIL, '').split('\n')[0].replace(/[@#]/g, '').replace(/\s+/g, ' ').trim();
  return {
    title: title || (request ? `[request] ${[...first].slice(0, 80).join('') || 'A printer'}` : `[feedback] ${notes[0].page}`),
    labels: request ? ['request'] : [],
    body: `${request ? 'Asked for' : 'Reported'} on the site${request ? '' : `, on ${SITE}${notes[0].page}`}.${notes.length > 1 ? ` ${notes.length} notes.` : ''}\n\n${notes.map((n) => quoted(n.text)).join('\n\n')}\n`,
  };
}

/** Makes the public issue with `gh`, and gives its address. No shell, and the text goes in as input, not as arguments. */
export function openIssue({ title, body, labels }) {
  return new Promise((resolve, reject) => {
    const p = spawn('gh', ['issue', 'create', '-R', REPO, `--title=${title}`, '--body-file', '-', ...labels.map((l) => `--label=${l}`)], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = ''; let err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.stdin.on('error', () => {}); // gh stopped before it read the text: 'close' below says why
    p.on('error', (e) => reject(new Error(e.code === 'ENOENT' ? 'The gh command is not installed.' : e.message)));
    p.on('close', (code) => {
      const url = out.match(/https:\/\/github\.com\/\S+\/issues\/\d+/)?.[0];
      if (url) resolve(url); // the issue exists, whatever else gh says
      else reject(new Error(`gh made no issue: ${clean(err).split('\n')[0] || `it stopped with ${code}`}`));
    });
    p.stdin.end(body);
  });
}

// ---- The database

const VOTES = `SELECT page, SUM(up) AS up, SUM(down) AS down FROM (
  SELECT page, up, down FROM tally UNION ALL SELECT page, vote = 1, vote = -1 FROM votes) GROUP BY page ORDER BY down DESC, up DESC, page`;
const marks = (ids) => ids.map(() => '?').join(',');
const today = () => new Date().toISOString().slice(0, 10);

/** Everything there is to do with the database. `sql(text, values)` gives rows; the tests pass their own. */
export function store(sql, { send = openIssue } = {}) {
  const check = (ids) => {
    const all = [...new Set(ids)];
    if (!all.length || all.length > MOST || all.some((n) => !Number.isSafeInteger(n) || n < 1)) throw new Error(`Name between 1 and ${MOST} notes by their numbers.`);
    return all;
  };
  const get = async (ids) => {
    const notes = await sql(`SELECT * FROM notes WHERE status = 'new' AND id IN (${marks(ids)}) ORDER BY id`, ids);
    if (notes.length !== ids.length) throw new Error('Some of these notes do not exist or were handled before.');
    if (new Set(notes.map((n) => n.kind)).size > 1) throw new Error('Do requests and mistakes in separate issues.');
    return notes;
  };
  return {
    votes: () => sql(VOTES),
    async notes() {
      const [{ n }] = await sql("SELECT COUNT(*) AS n FROM notes WHERE status = 'new'");
      return {
        total: n,
        list: await sql(`SELECT * FROM notes WHERE status = 'new' ORDER BY kind, id LIMIT ${SHOWN}`),
        stuck: await sql("SELECT * FROM notes WHERE status = 'opening' ORDER BY id LIMIT 50"),
      };
    },
    /** What the issue would say. Changes nothing. */
    draft: async (ids, title) => issueFor(await get(check(ids)), title),
    /** Notes → one public issue. The notes are taken first, so two clicks cannot make two issues. */
    async issue(ids, { title, body } = {}) {
      const all = check(ids);
      const first = issueFor(await get(all), title);
      const issue = { ...first, body: body || first.body };
      const mine = (await sql(`UPDATE notes SET status = 'opening' WHERE status = 'new' AND id IN (${marks(all)}) RETURNING id`, all)).map((r) => r.id);
      const back = () => (mine.length ? sql(`UPDATE notes SET status = 'new' WHERE status = 'opening' AND id IN (${marks(mine)})`, mine) : null);
      if (mine.length !== all.length) { await back(); throw new Error('Some of these notes were handled a moment ago. Nothing was sent.'); }
      let url;
      try { url = await send(issue); } catch (e) { await back(); throw e; }
      try { await sql(`UPDATE notes SET status = ?, handled = ? WHERE id IN (${marks(all)})`, [`issue ${url.split('/').pop()}`, today(), ...all]); } catch (e) {
        throw new Error(`The issue was made: ${url}. But the notes could not be marked (${e.message}). Mark them as done yourself: ${all.join(' ')}`);
      }
      return url;
    },
    /** Handled without an issue. `how` is done or spam. Also ends a note that got stuck while its issue was made. */
    async close(ids, how) {
      if (!['done', 'spam'].includes(how)) throw new Error('Only done or spam.');
      const all = check(ids);
      return (await sql(`UPDATE notes SET status = ?, handled = ? WHERE status IN ('new', 'opening') AND id IN (${marks(all)}) RETURNING id`, [how, today(), ...all])).length;
    },
    /** Makes notes new again, after a wrong click or a stuck issue. */
    async back(ids) {
      const all = check(ids);
      return (await sql(`UPDATE notes SET status = 'new', handled = NULL WHERE status IN ('opening', 'done', 'spam') AND id IN (${marks(all)}) RETURNING id`, all)).length;
    },
  };
}

/** Finds our database at Cloudflare. The token stays in here: it is in no message and no return value. */
export async function database({ file = process.env.MUSEUM_CF_TOKEN_FILE || path.join(os.homedir(), '.secrets/cloudflare-museum'), account = process.env.MUSEUM_CF_ACCOUNT, get = fetch } = {}) {
  if (!fs.existsSync(file)) throw new Error('There is no Cloudflare token yet. docs/feedback.md says how to make one and where to save it.');
  const token = fs.readFileSync(file, 'utf8').trim();
  // Checked here, because Node would print a token with a stray line end in its own error.
  if (!/^[\w-]{20,}$/.test(token)) throw new Error('The file with the Cloudflare token does not look like one token. Save it again.');
  const hide = (s) => clean(String(s).replaceAll(token, '[token]'));
  const call = async (p, init = {}) => {
    let r; let j;
    try {
      r = await get(`https://api.cloudflare.com/client/v4${p}`, { ...init, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(20000) });
      j = await r.json();
    } catch (e) { throw new Error(`Cloudflare did not answer properly${r ? ` (${r.status})` : ''}: ${hide(e.message)}`); }
    if (!j.success) throw new Error(`Cloudflare: ${hide(j.errors?.map((e) => e.message).join('; ') || r.status)}`);
    return j.result;
  };
  const accounts = account ? [account] : (await call('/accounts?per_page=50')).map((a) => a.id);
  for (const a of accounts) {
    const db = (await call(`/accounts/${encodeURIComponent(a)}/d1/database?name=museum-feedback`)).find((d) => d.name === 'museum-feedback');
    // Cloudflare documents the values as text. SQLite turns them back into numbers when it compares them with a number column.
    if (db) return async (sql, params = []) => (await call(`/accounts/${encodeURIComponent(a)}/d1/database/${db.uuid}/query`, { method: 'POST', body: JSON.stringify({ sql, params: params.map(String) }) }))[0].results || [];
  }
  throw new Error(accounts.length ? 'This token sees no database called museum-feedback.' : 'This token cannot list its account. Give it "Account Settings: Read", or set MUSEUM_CF_ACCOUNT to the account id.');
}
