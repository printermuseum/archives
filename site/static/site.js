// Extras only: kind and brand filters, table sorting and search. Every page reads fine without this file.
const base = document.body.dataset.base;
const brand = document.querySelector('#brand');
const brands = brand ? [...brand.options].slice(1) : [];
const kinds = [...document.querySelectorAll('[data-kind-filter]')];
const exhibits = [...document.querySelectorAll('.time .exhibit')];
const shown = { kind: '', brand: '' };
function show(change) {
  Object.assign(shown, change);
  const ofKind = (e) => !shown.kind || e.dataset.kind === shown.kind;
  const has = new Set(exhibits.filter(ofKind).map((e) => e.dataset.brand));
  if (shown.brand && !has.has(shown.brand)) shown.brand = '';
  for (const b of kinds) b.setAttribute('aria-pressed', String(b.dataset.kindFilter === shown.kind));
  brand.replaceChildren(brand.options[0], ...brands.filter((o) => has.has(o.value))); // only brands that made this kind
  if (brand) brand.value = shown.brand;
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
  history.pushState(null, '', hash ? `#${hash}` : location.pathname);
}
for (const b of kinds) b.addEventListener('click', () => pick({ kind: b.dataset.kindFilter }));
brand?.addEventListener('change', () => pick({ brand: brand.value }));
const fromAddress = () => {
  const want = location.hash.slice(1).split('/');
  show({ kind: want.find((w) => kinds.some((b) => b.dataset.kindFilter === w)) || '', brand: want.find((w) => brands.some((o) => o.value === w)) || '' });
};
if (brand) { if (location.hash) fromAddress(); for (const e of ['hashchange', 'popstate']) addEventListener(e, fromAddress); }

// "Ender-3", "ender 3" and "ender3" are the same name.
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}+.]/gu, '');
const words = (s) => s.split(/\s+/).map(plain).filter(Boolean);

// The box that narrows the list on a page, with the maker list and the ticks beside it. Empty sections go away.
const find = document.querySelector('[data-find]');
const maker = document.querySelector('#maker');
const ticked = document.querySelector('#ticked');
if (find) {
  const items = [...document.querySelectorAll(find.dataset.find)].map((el) => ({ el, text: plain(el.dataset.brandcard || (el.cells ? el.cells[0] : el).textContent) }));
  const sections = find.dataset.in ? [...document.querySelectorAll(find.dataset.in)].filter((s) => s.querySelector(find.dataset.find)) : [];
  const none = document.createElement('p'); none.textContent = 'Nothing here matches.'; none.hidden = true; none.setAttribute('role', 'status');
  find.closest('.filter').after(none);
  const narrow = () => {
    const terms = words(find.value); let left = 0;
    const only = ticked?.getAttribute('aria-pressed') === 'true';
    for (const { el, text } of items) {
      el.hidden = only ? !el.querySelector('input').checked : !terms.every((w) => text.includes(w)) || (Boolean(maker?.value) && el.dataset.maker !== maker.value);
      if (!el.hidden) left += 1;
    }
    for (const s of sections) s.hidden = !s.querySelector(`:is(${find.dataset.find}):not([hidden])`);
    none.hidden = left > 0;
  };
  find.addEventListener('input', () => { ticked?.setAttribute('aria-pressed', 'false'); narrow(); });
  maker?.addEventListener('change', narrow);
  if (ticked) {
    // Compare: tick rows, then show only those. The address keeps them: #creality/ender-3,prusa/mk3s
    const want = new Set(decodeURIComponent(location.hash.slice(1)).split(','));
    const boxes = items.map(({ el }) => {
      const b = document.createElement('input'); b.type = 'checkbox'; b.setAttribute('aria-label', `Compare ${el.cells[0].textContent}`); b.checked = want.has(el.dataset.key);
      const l = document.createElement('label'); l.className = 'tick'; l.append(b); el.cells[0].prepend(l); return [b, el.dataset.key];
    });
    const count = () => {
      const on = boxes.filter(([b]) => b.checked).map(([, k]) => k);
      ticked.disabled = !on.length; ticked.textContent = on.length ? `Show only the ticked ones (${on.length})` : 'Show only the ticked ones';
      if (!on.length) ticked.setAttribute('aria-pressed', 'false');
      history.replaceState(null, '', on.length ? `#${on.join(',')}` : location.pathname);
      return on.length;
    };
    for (const [b] of boxes) b.addEventListener('change', () => { count(); narrow(); });
    ticked.addEventListener('click', () => { ticked.setAttribute('aria-pressed', String(ticked.getAttribute('aria-pressed') !== 'true')); narrow(); });
    if (boxes.some(([b]) => b.checked)) { count(); ticked.setAttribute('aria-pressed', 'true'); narrow(); }
  }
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
    const n = Number(x) - Number(y);
    return (up ? 1 : -1) * (Number.isNaN(n) ? x.localeCompare(y, 'en', { numeric: true }) : n);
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

// How many letters two names differ by.
function apart(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row.at(-1);
}

const results = document.getElementById('results');
if (results) {
  const input = document.querySelector('.bigsearch input');
  const load = Promise.all(['search', 'files', 'software', 'parts'].map((n) => fetch(`${base}api/v1/${n}.json`).then((r) => (r.ok ? r.json() : null), () => null)));
  const run = async () => {
    const [s, f, w, q] = await load;
    const terms = words(input.value); const whole = plain(input.value);
    history.replaceState(null, '', terms.length ? `?q=${encodeURIComponent(input.value)}` : location.pathname);
    if (!s) { results.textContent = 'The search list did not load. Reload the page to try again.'; return; }
    const all = [
      ...s.entries.filter((e) => e.type === 'brand' || e.type === 'machine').map((e) => ({ kind: e.type === 'brand' ? 'Brands' : 'Printers', title: e.title, text: e.text, url: `${base}${e.key}/` })),
      ...s.entries.filter((e) => e.type === 'community').map((e) => ({ kind: 'Community builds', title: e.title, text: e.text, url: `${base}community/${e.key}/` })),
      ...s.entries.filter((e) => e.type === 'mod').map((e) => { const [at, id] = e.key.split('#'); return { kind: 'Mods', title: e.title, text: e.text, url: `${base}${at === 'general' ? 'mods' : at}/#mod-${id}` }; }),
      ...(f?.files || []).map((x) => ({ kind: 'Files', title: x.name, text: x.description || '', url: `${base}${x.machine}/` })),
      ...(q?.parts || []).map((x) => ({ kind: 'Parts', title: x.name, text: `${x.maker}. ${x.summary} ${x.aliases.join(' ')}`, url: `${base}parts/${x.key}/` })),
      ...(w?.projects || []).map((x) => ({ kind: 'Software', title: x.name, text: `${x.description || ''} ${x.source}`, url: x.url })),
    ];
    for (const h of all) { h.name = plain(h.title); h.all = `${h.name} ${plain(h.text)}`; }
    // The thing itself first, then names that hold the words, then pages that only mention them.
    const score = (h) => (h.name === whole ? 0 : h.name.endsWith(whole) ? 1 : h.name.includes(whole) ? 2 : terms.every((w) => h.name.includes(w)) ? 3 : 4);
    const hits = terms.length ? all.filter((h) => h.all.includes(whole) || terms.every((w) => h.all.includes(w))).map((h) => ({ ...h, score: score(h) })).sort((a, b) => a.score - b.score) : [];
    results.replaceChildren();
    if (!terms.length) results.textContent = 'Type a printer, brand, part, file or program: for example Ender 3, RAMPS 1.4, TAZ or Marlin.';
    if (terms.length && !hits.length) {
      const near = [...new Set(all.filter((h) => h.kind !== 'Files' && h.kind !== 'Software' && h.kind !== 'Mods').map((h) => [apart(h.name, whole), h.title, h.kind]).filter(([d]) => d <= Math.max(1, Math.floor(whole.length / 4))).sort((a, b) => a[0] - b[0]).map(([, n]) => n))].slice(0, 5);
      const p = document.createElement('p'); p.append(`Nothing matches “${input.value}”.${near.length ? ' Did you mean ' : ' Try a model name, such as Ender 3 or TAZ. Missing a printer? Tell us below.'}`);
      near.forEach((n, i) => { const a = document.createElement('a'); a.href = `?q=${encodeURIComponent(n)}`; a.textContent = n; p.append(i ? ', ' : '', a); });
      if (near.length) p.append('?');
      results.append(p);
    }
    const best = (kind) => (hits.find((h) => h.kind === kind)?.score ?? 9) + (kind === 'Files' || kind === 'Software' || kind === 'Mods' ? 2 : 0); // the machine or part before a program named after it
    for (const kind of ['Printers', 'Brands', 'Community builds', 'Parts', 'Files', 'Software', 'Mods'].sort((a, b) => best(a) - best(b))) {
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

// Some big downloads are saved by the page: text files from our repository, which a browser would show, and STEP
// files, which are stored compressed (.step.gz) and unpacked here.
async function saveFile(link) {
  if (link.getAttribute('aria-busy')) return;
  link.setAttribute('aria-busy', 'true');
  try {
    const r = await fetch(link.href);
    if (!r.ok) throw new Error(r.status);
    let file = await r.blob();
    let name = decodeURIComponent(new URL(link.href).pathname.split('/').pop());
    if (name.endsWith('.step.gz')) {
      const [x, y] = new Uint8Array(await file.slice(0, 2).arrayBuffer()); // a server may have unpacked it already
      if (x === 0x1f && y === 0x8b) file = await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
      name = name.slice(0, -3);
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch { location.href = link.href; }
  link.removeAttribute('aria-busy');
}
addEventListener('click', (e) => {
  const link = e.target.closest?.('a[data-save]');
  if (!link || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  saveFile(link);
});
// The "page not found" page: an old address of a file goes on to where the file is now.
const moved = document.getElementById('moved');
if (moved && location.pathname.startsWith(moved.dataset.from)) {
  const link = moved.querySelector('a');
  const kind = location.pathname.split('.').pop().toLowerCase();
  const packed = moved.dataset.packed.split(' ').includes(kind);
  link.href = packed ? `${location.pathname}.gz` : moved.dataset.to + location.pathname.slice(moved.dataset.from.length);
  link.parentElement.hidden = false;
  if (packed || moved.dataset.text.split(' ').includes(kind)) { link.setAttribute('data-save', ''); saveFile(link); } else location.replace(link.href);
}

// Viewers: nothing big loads until its button is pressed. Then the viewer takes the button's place.
const addStyle = (el, attrs) => { for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };
const make = {
  async model(src, title, from) {
    self.ModelViewerElement = { ...self.ModelViewerElement, meshoptDecoderLocation: `${base}vendor/meshopt_decoder.js` };
    await import(`${base}vendor/model-viewer.min.js`);
    return addStyle(document.createElement('model-viewer'), { src: src[0], alt: title, 'camera-controls': '', 'touch-action': 'pan-y', 'camera-orbit': from || '0deg 35deg auto', 'shadow-intensity': '0.6', exposure: '1' });
  },
  async kicad(src, title) {
    await import(`${base}vendor/kicanvas.js`);
    const el = addStyle(document.createElement('kicanvas-embed'), { controls: 'full', controlslist: 'nodownload nooverlay', 'aria-label': title });
    for (const s of src) el.append(addStyle(document.createElement('kicanvas-source'), { src: s }));
    return el;
  },
  async svg(src, title) {
    const el = document.createElement('div');
    for (const [i, s] of src.entries()) {
      const a = addStyle(document.createElement('a'), { href: s });
      a.append(addStyle(document.createElement('img'), { src: s, alt: src.length > 1 ? `${title}, sheet ${i + 1}` : title, loading: 'lazy' }));
      el.append(a);
    }
    return el;
  },
  async frame(src, title) {
    const box = addStyle(document.createElement('div'), { class: 'frame-box' });
    const frame = addStyle(document.createElement('iframe'), { src: src[0], title, allow: 'fullscreen; xr-spatial-tracking', allowfullscreen: '' });
    // The program inside is a large download, and a dropped connection stops it for good: this starts it again without losing your place.
    const again = addStyle(document.createElement('button'), { type: 'button', class: 'again' });
    again.textContent = 'Reload the viewer';
    again.addEventListener('click', () => { frame.src = src[0]; });
    box.append(frame, again);
    return box;
  },
};
// On a phone the moving printer says how tall it is, and its frame grows when a part of it unfolds
addEventListener('message', (e) => {
  if (e.data?.type !== 'viewer-height') return;
  const f = [...document.querySelectorAll('.live iframe')].find((x) => x.contentWindow === e.source);
  const n = Number(e.data.height);
  if (f) f.style.height = n > 0 ? `${Math.min(3000, Math.max(300, n))}px` : '';
});
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', async () => {
  b.disabled = true;
  const label = b.querySelector('.btn');
  const was = label.textContent;
  label.textContent = 'Loading';
  try {
    const el = await make[b.dataset.view](b.dataset.src.split(' '), b.dataset.title, b.dataset.from);
    b.parentElement.classList.add('open');
    b.replaceWith(el);
    if (matchMedia('(max-width:44rem)').matches && el.querySelector('iframe')) el.querySelector('iframe').scrollIntoView({ block: 'start' });
  } catch {
    b.disabled = false;
    label.textContent = `${was}: it did not load, try again`;
  }
});

// Boards sold in several versions: one model, and a button for each version. The address keeps the choice (#version=5XC).
const pickers = [...document.querySelectorAll('.versions')].map((group) => {
  const section = group.closest('section');
  const buttons = [...group.querySelectorAll('[data-version]')];
  const about = section.querySelector('.vabout');
  const still = section.querySelector('.viewer.model img')?.getAttribute('src');
  const chosen = () => buttons.find((b) => b.getAttribute('aria-pressed') === 'true');
  const apply = (button) => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    if (about.textContent !== button.dataset.about) about.textContent = button.dataset.about;
    const img = section.querySelector('.viewer.model button img');
    if (img) img.src = button.dataset.picture || still;
    const model = section.querySelector('model-viewer');
    if (model?.loaded) model.variantName = button.dataset.version;
  };
  // The viewer arrives later, when somebody asks for it. Its load event does not bubble, so it is caught on the way down.
  section.addEventListener('load', (e) => { if (e.target.localName === 'model-viewer') e.target.variantName = chosen().dataset.version; }, true);
  for (const b of buttons) b.addEventListener('click', () => { apply(b); history.replaceState(null, '', `#version=${b.dataset.version}`); });
  return { apply, buttons };
});
const versionFromAddress = () => {
  const id = /^#version=([A-Za-z0-9-]+)$/.exec(location.hash)?.[1];
  for (const { apply, buttons } of pickers) {
    const button = buttons.find((b) => b.dataset.version === id);
    if (button) apply(button);
  }
};
versionFromAddress();
addEventListener('hashchange', versionFromAddress);

// A link to one mod opens the folded list it is in.
const showMod = () => {
  if (!location.hash.startsWith('#mod-')) return;
  const li = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const box = li?.closest('details');
  if (box && !box.open) { box.open = true; li.scrollIntoView(); }
};
showMod(); addEventListener('hashchange', showMod);
