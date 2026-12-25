// Extras only: kind and brand filters, table sorting and search. Every page reads fine without this file.
const base = document.body.dataset.base;
const filters = [...document.querySelectorAll('[data-filter]')];
const kinds = [...document.querySelectorAll('[data-kind-filter]')];
const exhibits = [...document.querySelectorAll('.time .exhibit')];
const shown = { kind: '', brand: '' };
function show(change) {
  Object.assign(shown, change);
  const ofKind = (e) => !shown.kind || e.dataset.kind === shown.kind;
  const has = new Set(exhibits.filter(ofKind).map((e) => e.dataset.brand));
  if (shown.brand && !has.has(shown.brand)) shown.brand = '';
  for (const b of kinds) b.setAttribute('aria-pressed', String(b.dataset.kindFilter === shown.kind));
  for (const b of filters) {
    b.setAttribute('aria-pressed', String(b.dataset.filter === shown.brand));
    b.hidden = Boolean(b.dataset.filter) && !has.has(b.dataset.filter);
  }
  let last;
  for (const e of exhibits) {
    e.hidden = !ofKind(e) || (Boolean(shown.brand) && e.dataset.brand !== shown.brand);
    if (e.hidden) continue;
    e.querySelector('.yr').textContent = e.dataset.year === last ? '' : e.dataset.year; // the first one shown carries the year
    last = e.dataset.year;
  }
}
// The address keeps the choice: #resin, #wanhao or #resin/wanhao.
function pick(change) {
  show(change);
  const hash = [shown.kind, shown.brand].filter(Boolean).join('/');
  history.replaceState(null, '', hash ? `#${hash}` : location.pathname);
}
for (const b of kinds) b.addEventListener('click', () => pick({ kind: b.dataset.kindFilter }));
for (const b of filters) b.addEventListener('click', () => pick({ brand: b.dataset.filter }));
if (filters.length && location.hash) {
  const want = location.hash.slice(1).split('/');
  show({ kind: want.find((w) => kinds.some((b) => b.dataset.kindFilter === w)) || '', brand: want.find((w) => filters.some((b) => b.dataset.filter === w)) || '' });
}

for (const b of document.querySelectorAll('[data-sort]')) b.addEventListener('click', () => {
  const th = b.closest('th'); const body = b.closest('table').tBodies[0]; const i = Number(b.dataset.sort);
  const up = th.getAttribute('aria-sort') !== 'ascending';
  for (const x of th.parentElement.children) x.removeAttribute('aria-sort');
  th.setAttribute('aria-sort', up ? 'ascending' : 'descending');
  const val = (r) => r.cells[i].dataset.v ?? r.cells[i].textContent;
  body.append(...[...body.rows].sort((a, c) => {
    const x = val(a); const y = val(c);
    if (x === '' || y === '') return (x === '') - (y === ''); // blanks stay last either way
    return (up ? 1 : -1) * x.localeCompare(y, 'en', { numeric: true });
  }));
});

for (const b of document.querySelectorAll('[data-copy]')) b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch {
    getSelection().selectAllChildren(b.previousElementSibling); b.textContent = 'Selected'; // no clipboard access: ready for Ctrl+C
  }
  setTimeout(() => { b.textContent = 'Copy'; }, 2000);
});

// Votes and notes go to a small box of our own (docs/feedback.md). The vote is remembered in this browser only.
const box = document.body.dataset.feedback;
const feedback = document.querySelector('.feedback');
if (box && feedback) {
  const page = document.title.startsWith('Page not found') ? '/404.html' : location.pathname.replace(/index\.html$/, '');
  const said = feedback.querySelector('.said');
  const send = async (path, body) => {
    let r; let answer;
    try {
      r = await fetch(`${box}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ page, ...body }) });
      answer = await r.json();
    } catch { /* the box is down or full: the browser's own words for it help nobody */ }
    if (!r?.ok || !answer?.ok) throw new Error(answer?.error || 'That did not arrive. Try again later.');
  };
  const form = (kind) => feedback.querySelector(`[data-note=${kind}]`);
  const failed = (e) => { said.textContent = e.message; };

  const votes = feedback.querySelector('.votes');
  if (votes) {
    const key = `vote ${page}`;
    let mine = 0;
    try { mine = Number(localStorage.getItem(key)) || 0; } catch { /* storage is off: votes still work */ }
    let busy = false; // one press at a time, so the last one is the one that counts
    const paint = () => { for (const b of votes.querySelectorAll('button')) b.setAttribute('aria-pressed', String(Number(b.dataset.vote) === mine)); };
    votes.hidden = false; paint();
    for (const b of votes.querySelectorAll('button')) b.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      const before = mine;
      mine = Number(b.dataset.vote) === mine ? 0 : Number(b.dataset.vote);
      paint(); form('wrong').hidden = mine !== -1; said.textContent = '';
      try {
        await send('/vote', { vote: mine });
        try { localStorage.setItem(key, String(mine)); } catch { /* as above */ }
        if (mine === 1) said.textContent = 'Thank you.';
      } catch (e) { mine = before; paint(); form('wrong').hidden = true; failed(e); }
      busy = false;
    });
  }
  feedback.querySelector('[data-request]')?.addEventListener('click', (e) => { e.preventDefault(); form('request').hidden = false; form('request').text.focus(); });
  for (const f of feedback.querySelectorAll('.note')) f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const go = f.querySelector('button'); go.disabled = true;
    try { await send('/note', { kind: f.dataset.note, text: f.text.value, website: f.website.value }); f.hidden = true; f.reset(); said.textContent = 'Thank you. We read every note.'; } catch (x) { failed(x); }
    go.disabled = false;
  });
}

const results = document.getElementById('results');
if (results) {
  const input = document.querySelector('.bigsearch input');
  const load = Promise.all(['search', 'files', 'software', 'parts'].map((n) => fetch(`${base}api/v1/${n}.json`).then((r) => (r.ok ? r.json() : null), () => null)));
  const run = async () => {
    const [s, f, w, q] = await load;
    const terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    history.replaceState(null, '', terms.length ? `?q=${encodeURIComponent(input.value)}` : location.pathname);
    if (!s) { results.textContent = 'The search list did not load. Reload the page to try again.'; return; }
    const all = [
      ...s.entries.filter((e) => e.type === 'brand' || e.type === 'machine').map((e) => ({ kind: e.type === 'brand' ? 'Brands' : 'Printers', title: e.title, text: e.text, url: `${base}${e.key}/` })),
      ...(f?.files || []).map((x) => ({ kind: 'Files', title: x.name, text: x.description || '', url: `${base}${x.machine}/` })),
      ...(q?.parts || []).map((x) => ({ kind: 'Parts', title: x.name, text: `${x.maker}. ${x.summary} ${x.aliases.join(' ')}`, url: `${base}parts/${x.kind}/#${x.key.split('/').slice(1).join('-')}` })),
      ...(w?.projects || []).map((x) => ({ kind: 'Software', title: x.name, text: `${x.description || ''} ${x.source}`, url: x.url })),
    ];
    const score = (h) => (terms.every((t) => h.title.toLowerCase().includes(t)) ? 0 : 1);
    const hits = terms.length ? all.filter((h) => terms.every((t) => `${h.title} ${h.text}`.toLowerCase().includes(t))).sort((a, b) => score(a) - score(b)) : [];
    results.replaceChildren();
    if (terms.length && !hits.length) results.textContent = `Nothing matches “${input.value}”. Try a model name, such as Ender 3 or TAZ. Missing a printer? Tell us below.`;
    for (const kind of ['Printers', 'Brands', 'Parts', 'Files', 'Software']) {
      const list = hits.filter((h) => h.kind === kind).slice(0, 40);
      if (!list.length) continue;
      const h2 = document.createElement('h2'); h2.textContent = kind;
      const ul = document.createElement('ul'); ul.className = 'files';
      for (const h of list) {
        const li = document.createElement('li'); const a = document.createElement('a'); const p = document.createElement('span');
        a.href = h.url; a.textContent = h.title; p.textContent = h.text.length > 180 ? `${h.text.slice(0, 180)}…` : h.text;
        li.append(a, p); ul.append(li);
      }
      results.append(h2, ul);
    }
  };
  input.value = new URLSearchParams(location.search).get('q') || '';
  input.form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  input.addEventListener('input', run);
  run();
}
