// Extras only: brand filter, table sorting and search. Every page reads fine without this file.
const base = document.body.dataset.base;
const filters = [...document.querySelectorAll('[data-filter]')];
function show(brand) {
  for (const b of filters) b.setAttribute('aria-pressed', String(b.dataset.filter === brand));
  let last;
  for (const e of document.querySelectorAll('.time .exhibit')) {
    e.hidden = Boolean(brand) && e.dataset.brand !== brand;
    if (e.hidden) continue;
    e.querySelector('.yr').textContent = e.dataset.year === last ? '' : e.dataset.year; // the first one shown carries the year
    last = e.dataset.year;
  }
}
for (const b of filters) b.addEventListener('click', () => { show(b.dataset.filter); history.replaceState(null, '', b.dataset.filter ? `#${b.dataset.filter}` : location.pathname); });
if (filters.length && filters.some((b) => b.dataset.filter === location.hash.slice(1))) show(location.hash.slice(1));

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
    if (terms.length && !hits.length) results.textContent = `Nothing matches “${input.value}”. Try a model name, such as Ender 3 or TAZ.`;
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
