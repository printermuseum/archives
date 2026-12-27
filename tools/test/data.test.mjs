// node --test tools/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validate, partProblems } from '../validate.mjs';
import { buildApi, checkApi } from '../export.mjs';
import { loadAll } from '../lib/data.mjs';

const clone = (x) => structuredClone(x);
const printrbot = () => clone(loadAll().filter((b) => b.id === 'printrbot'));

test('the repo data validates with no errors', () => {
  const { errors } = validate();
  assert.deepEqual(errors, []);
});

test('an unknown source id is an error', () => {
  const brands = printrbot();
  brands[0].machines.find((m) => m.id === 'simple-pro').data.specs.bed.sources = ['nope'];
  const { errors } = validate({ brands, checkFiles: false });
  assert.ok(errors.some((e) => /unknown source "nope"/.test(e.msg)), JSON.stringify(errors));
});

test('a file picture must belong to a listed file', () => {
  const brands = printrbot();
  const m = brands[0].machines.find((x) => x.id === 'play');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'thumbs-'));
  fs.cpSync(m.dir, dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'thumbs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'thumbs', 'no-such-file.webp'), '');
  m.dir = dir;
  const { errors } = validate({ brands, checkFiles: false });
  fs.rmSync(dir, { recursive: true });
  assert.ok(errors.some((e) => /belongs to no file/.test(e.msg)), JSON.stringify(errors));
});

test('a sourced fact without sources is an error', () => {
  const brands = printrbot();
  brands[0].machines.find((m) => m.id === 'simple-pro').data.specs.bed = { value: 'Heated', confidence: 'sourced' };
  const { errors } = validate({ brands, checkFiles: false });
  assert.ok(errors.some((e) => /specs\/bed/.test(e.msg)), JSON.stringify(errors));
});

test('a disputed fact needs competing values', () => {
  const brands = printrbot();
  brands[0].machines.find((m) => m.id === 'simple-pro').data.price = { confidence: 'disputed', sources: [] };
  const { errors } = validate({ brands, checkFiles: false });
  assert.ok(errors.some((e) => /\/price/.test(e.msg)), JSON.stringify(errors));
});

test('a wrong checksum is caught', () => {
  const brands = printrbot();
  const m = brands[0].machines.find((x) => x.id === 'simple-pro');
  m.files.data.files.find((f) => f.id === 'g2core-170411').sha256 = '0'.repeat(64);
  const { errors } = validate({ brands });
  assert.ok(errors.some((e) => /sha256 is db6aeb59/.test(e.msg)), JSON.stringify(errors));
});

test('an email address in a data file is an error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdx-'));
  try {
    const brands = printrbot();
    brands[0].machines.find((m) => m.id === 'simple-pro').mods[0].data.author = 'someone@example.com';
    const { errors } = validate({ brands, checkFiles: false });
    assert.ok(errors.some((e) => /author/.test(e.msg)), JSON.stringify(errors));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a units/ folder is an error: pages describe the stock machine, not one owner\'s unit', () => {
  const brands = printrbot();
  const m = brands[0].machines.find((x) => x.id === 'simple-pro');
  fs.mkdirSync(path.join(m.dir, 'units'), { recursive: true });
  try {
    const { errors } = validate({ brands, checkFiles: false });
    assert.ok(errors.some((e) => /units\//.test(e.msg)), JSON.stringify(errors));
  } finally {
    fs.rmSync(path.join(m.dir, 'units'), { recursive: true, force: true });
  }
});

test('the export matches the v1 API contract', () => {
  const api = buildApi({ history: false, siteUrl: 'https://example.org/pdx', repoUrl: 'https://github.com/example/archives' });
  assert.deepEqual(checkApi(api.files), []);
  const index = api.files.get('index.json');
  assert.equal(index.api_version, 1);
  assert.ok(index.machines.some((m) => m.key === 'printrbot/simple-pro'));
  const sp = api.files.get('machines/printrbot/simple-pro.json');
  assert.equal(sp.files.find((f) => f.id === 'g2core-170411').download_url, 'https://example.org/pdx/api/v1/assets/brands/printrbot/simple-pro/files/G2core170411.bin');
  assert.equal(sp.edit_url, 'https://github.com/example/archives/edit/main/brands/printrbot/simple-pro/machine.yaml');
});

test('a rebrand points to its original, and the original lists it', () => {
  const brands = loadAll();
  const [a, b] = brands.flatMap((x) => x.machines.map((m) => ({ x, m })));
  a.m.data.built_on = { relation: 'rebrand', name: 'Original', machine: `${b.x.id}/${b.m.id}`, sources: [a.m.data.sources[0].id] };
  const api = buildApi({ brands, history: false });
  const get = (y) => api.files.get(`machines/${y.x.id}/${y.m.id}.json`);
  assert.equal(get(a).built_on.machine, `${b.x.id}/${b.m.id}`);
  assert.equal(get(b).sold_as[0].machine, `${a.x.id}/${a.m.id}`);
  assert.deepEqual(checkApi(api.files), []);
});

test('parts: lineage runs both ways, printers link, and unknown sources are errors', () => {
  const [b] = loadAll(); const m = `${b.id}/${b.machines[0].id}`;
  const src = [{ id: 'a', title: 'A', url: 'https://example.org/', kind: 'community' }];
  const partFiles = [
    { kind: 'hotends', maker: 'x', file: 'parts/hotends/x.yaml', data: { maker: 'X', sources: src, parts: [{ id: 'one', name: 'One', summary: 's', released: '2010', used_in: [m, 'Some kit'], sources: ['a'] }] } },
    { kind: 'hotends', maker: 'y', file: 'parts/hotends/y.yaml', data: { maker: 'Y', sources: src, parts: [{ id: 'two', name: 'Two', summary: 's', released: '2012', based_on: [{ name: 'One', part: 'x/one', sources: ['a'] }], sources: ['a'] }] } },
  ];
  const api = buildApi({ partFiles, history: false });
  assert.deepEqual(checkApi(api.files), []);
  const [one, two] = api.files.get('parts.json').parts;
  assert.equal(one.led_to[0].part, two.key);
  assert.equal(two.based_on[0].part, one.key);
  assert.deepEqual(one.used_in.map((u) => u.machine), [m, null]);
  assert.deepEqual(partProblems(partFiles, new Set([m])), []);
  partFiles[1].data.parts[0].sources = ['nope'];
  assert.match(partProblems(partFiles, new Set([m]))[0].msg, /unknown source "nope"/);
});

test('coverage: every item has a known author, runs oldest first, and links only to real pages', () => {
  const api = buildApi({ history: false });
  const { authors, items } = api.files.get('coverage.json');
  const ids = new Set(authors.map((a) => a.id)), pages = new Set(api.files.get('index.json').machines.map((m) => m.key));
  assert.ok(items.length > 0);
  assert.ok(items.every((i, n) => ids.has(i.author) && (!n || items[n - 1].date <= i.date) && i.machines.every((m) => pages.has(m))));
  assert.equal(authors.reduce((n, a) => n + a.count, 0), items.length);
});

test('the API never exposes local filesystem paths', () => {
  const api = buildApi({ history: false });
  const text = JSON.stringify([...api.files.values()]);
  assert.ok(!text.includes(os.homedir()), 'home directory leaked into the API');
  assert.ok(!/"(dir|file)":"\//.test(text));
});

test('the site reads only the API, never the YAML data', () => {
  const dir = new URL('../../site/', import.meta.url);
  for (const f of ['build.mjs', 'agents.mjs', 'static/site.js']) {
    const text = fs.readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/from 'yaml'|\.yaml\b|\.\.\/brands|schema\/fields/.test(text), `site/${f} refers to the YAML data; it must use api/v1/ only`);
  }
});

test('model versions: missing files, unknown variants and dropped share-alike are errors', () => {
  const brands = printrbot();
  const play = brands[0].machines.find((m) => m.id === 'play');
  const v = { id: 'factory', kind: 'factory', name: 'Factory CAD', file: 'model/nope.sc', summary: 'x', based_on: 'play-step', licence: 'CC-BY-4.0', variants: ['nope'] };
  play.data.model = { status: 'done', versions: [v, { ...v, file: 'model/nope-2.sc' }] };
  const { errors } = validate({ brands, checkFiles: false });
  for (const re of [/model\/nope\.sc does not exist/, /unknown variant "nope"/, /must be CC-BY-SA too/, /duplicate model version id/]) assert.ok(errors.some((e) => re.test(e.msg)), `${re} in ${JSON.stringify(errors)}`);
});

test('a done model needs at least one version', () => {
  const brands = printrbot();
  brands[0].machines.find((m) => m.id === 'play').data.model = { status: 'done' };
  const { errors } = validate({ brands, checkFiles: false });
  assert.ok(errors.some((e) => /versions/.test(e.msg)), JSON.stringify(errors));
});

test('unofficial CAD is an error until it has been checked', () => {
  const brands = loadAll();
  const m = brands.flatMap((b) => b.machines).find((x) => x.files?.data.files.some((f) => f.kind === 'cad' && f.status === 'archived') && x.data.model?.versions);
  const f = m.files.data.files.find((x) => x.kind === 'cad' && x.status === 'archived');
  const seen = () => validate({ brands, checkFiles: false }).errors.filter((e) => /unofficial CAD|not made from the maker/.test(e.msg)).length;
  assert.equal(seen(), 0);
  f.cad_origin = 'unofficial';
  m.data.model.status = 'done';
  assert.ok(seen() >= 1);
  const ok = { by: 'A tester', date: '2026-12-24', against: ['a stock machine'] };
  f.cad_check = ok;
  for (const v of m.data.model.versions) v.checked = ok;
  assert.equal(seen(), 0);
});

test('mod links: a mod is written up or a link, never both, and based_on leads somewhere', () => {
  const brands = printrbot();
  // Only one brand is loaded here, so the real lists would point at printers it can't see.
  for (const x of brands[0].machines) x.modLinks = null;
  const m = brands[0].machines.find((x) => x.id === 'simple-pro');
  const link = { id: 'a-link', title: 'A link', author: 'someone', url: 'https://example.com/a', type: 'hardware', summary: 'One line.', checked: '2026-12-27' };
  const run = (...data) => {
    m.modLinks = { file: `${m.dir}/mod-links.yaml`, data };
    return validate({ brands, checkFiles: false }).errors.filter((e) => /mod-links/.test(e.file)).map((e) => e.msg).join('\n');
  };
  const mod = m.mods.find((x) => x.data.links?.length).data;
  assert.equal(run(link, { ...link, id: 'b-link', url: 'https://example.com/b', based_on: [{ name: 'A link', mod: 'a-link' }, { name: 'Play', machine: 'printrbot/play' }] }), '');
  assert.match(run({ ...link, id: mod.id }), /not both/);
  assert.match(run({ ...link, url: `${mod.links[0].url}/` }), /is already in brands/);
  assert.match(run(link, { ...link, id: 'b-link' }), /already in this list/);
  assert.match(run({ ...link, based_on: [{ name: 'Nothing', mod: 'nothing' }] }), /not another mod or link/);
  assert.match(run({ ...link, based_on: [{ name: 'Nothing', machine: 'printrbot/nothing' }] }), /not in the archive/);
  assert.match(run({ ...link, based_on: [{ name: 'No address' }] }), /based_on/);
  assert.match(run({ ...link, checked: undefined }), /checked/);
});

test('general mods: a group, printers that exist, and no address that a printer already lists', () => {
  const brands = printrbot();
  const mod = brands[0].machines.find((x) => x.id === 'simple-pro').mods.find((x) => x.data.links?.length).data;
  const x = { id: 'a-tool', title: 'A tool', author: 'someone', url: 'https://example.com/a', type: 'software', group: 'slicing', summary: 'One line.', checked: '2026-12-27' };
  const run = (...generalMods) => validate({ brands, generalMods, checkFiles: false }).errors.filter((e) => /general/.test(e.file)).map((e) => e.msg).join('\n');
  assert.equal(run({ ...x, machines: ['printrbot/play'] }), '');
  assert.match(run({ ...x, group: undefined }), /group/);
  assert.match(run({ ...x, group: 'other' }), /group/);
  assert.match(run({ ...x, colour: 'red' }), /unevaluated/);
  assert.match(run({ ...x, machines: ['printrbot/nothing'] }), /not in the archive/);
  assert.match(run({ ...x, url: mod.links[0].url }), /not both/);
  assert.match(run(x, { ...x, id: 'b-tool' }), /already in this list/);
});
