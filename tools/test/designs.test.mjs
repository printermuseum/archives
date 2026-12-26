// Design files of boards (parts/designs.json) and the badges that say who made a file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDesigns, designProblems } from '../lib/designs.mjs';
import { fromMaker, fileBadge, versionBadge, designBadge } from '../lib/badges.mjs';
import { validate, partProblems } from '../validate.mjs';
import { buildApi, checkApi } from '../export.mjs';

const keys = new Set(['boards/x/one']);
const design = (over = {}) => ({
  id: 'x/one', parts: ['boards/x/one'], title: 'One', rev: '', licence: 'CC BY-SA 3.0', credit: 'X', source_url: 'https://example.org/one.brd', format: 'Eagle',
  route: 'Converted.', native: false, colour: null, colour_known: false, components: 3, placeholders: 0,
  picture: 'x/one/view/board.webp', model: 'x/one/view/board.glb', model_size: 10, board: 'x/one/converted/board.kicad_pcb', schematics: [],
  files: [{ path: 'x/one/original/One Board.brd', kind: 'original', label: 'Eagle board', size: 1 }], ...over,
});
const doc = (...designs) => ({ base: 'https://example.org/boards/', repo: 'https://example.org/repo', designs });

test('designs: a good document and a missing file have no problems', () => {
  assert.deepEqual(designProblems(doc(design()), keys), []);
  assert.deepEqual(designProblems(null, keys), []);
  assert.equal(loadDesigns('/nowhere/designs.json'), null);
});

test('designs: unknown part, missing fields, no licence, plain http, and a model with placeholders are problems', () => {
  const found = (over, re) => assert.ok(designProblems(doc(design(over)), keys).some((m) => re.test(m)), `${re} in ${JSON.stringify(designProblems(doc(design(over)), keys))}`);
  found({ parts: ['boards/x/two'] }, /has no entry/);
  found({ title: '' }, /title is missing/);
  found({ licence: 'not stated' }, /licence is not set/);
  found({ source_url: 'http://example.org/' }, /source_url must be an https/);
  found({ placeholders: 2 }, /model must be null/);
  found({ placeholders: 2 }, /picture must be null/);
  found({ placeholders: null }, /model must be null/);
  found({ model: 'https://elsewhere.org/a.glb' }, /path below base/);
  found({ files: [{ path: '../a', kind: 'original', label: 'a' }] }, /path below base/);
  assert.ok(designProblems({ ...doc(design()), base: 'http://example.org/' }, keys).length);
  assert.ok(validate({ checkFiles: false, designs: doc(design({ parts: ['boards/no/such'] })) }).errors.some((e) => /designs\.json/.test(e.file)));
});

test('the export gives each part its designs, with full addresses, and works without the file', () => {
  const real = 'boards/printrbot/printrboard';
  const api = buildApi({ history: false, designs: doc(design({ parts: [real] }), design({ id: 'x/two', parts: [real], placeholders: 4, model: null, picture: null })) });
  assert.deepEqual(checkApi(api.files), []);
  const part = api.files.get('parts.json').parts.find((p) => p.key === real);
  assert.equal(part.designs.length, 2);
  assert.equal(part.designs[0].files[0].url, 'https://example.org/boards/x/one/original/One%20Board.brd');
  assert.deepEqual(part.designs[0].files[0].badge, { kind: 'official', label: 'Official source' });
  assert.equal(part.designs[1].model, null);
  const bare = buildApi({ history: false, designs: null });
  assert.deepEqual(checkApi(bare.files), []);
  assert.ok(bare.files.get('parts.json').parts.every((p) => p.designs.length === 0));
});

test('badges: the maker, us, or somebody else', () => {
  const brand = { links: [{ kind: 'official', url: 'https://printrbot.com' }, { kind: 'repo', url: 'https://github.com/Printrbot' }, { kind: 'forum', url: 'https://forum.example.org' }] };
  for (const u of ['https://printrbot.com/a.zip', 'https://help.printrbot.com/a', 'https://web.archive.org/web/20150101000000/http://printrbot.com/a', 'https://raw.githubusercontent.com/Printrbot/x/main/a']) assert.ok(fromMaker(u, brand), u);
  for (const u of ['https://github.com/someone/printrbot', 'https://forum.example.org/a', 'https://notprintrbot.com/a', null]) assert.ok(!fromMaker(u, brand), String(u));
  assert.equal(fileBadge({ kind: 'cad', cad_origin: 'official' }, brand).label, 'Official source');
  assert.equal(fileBadge({ kind: 'cad', cad_origin: 'unofficial', origin_url: 'https://printrbot.com/a' }, brand).label, 'Community');
  assert.equal(fileBadge({ kind: 'manual', origin_url: 'https://example.net/a' }, brand), null);
  assert.equal(versionBadge({ official: true }).label, 'Built by us from the official CAD');
  assert.equal(versionBadge({ official: false, kind: 'modelled' }).label, 'Built by us from measurements');
  assert.equal(designBadge({ kind: 'original' }, { official: false }).label, 'Community');
  assert.equal(designBadge({ kind: 'original' }, { rev: '1.2.1, changed by someone' }).label, 'Community');
  assert.equal(designBadge({ kind: 'converted' }, {}).label, 'Built by us');
});

test('accessories: a group is required there and not allowed elsewhere, and software reaches the API', () => {
  const part = (kind, over) => [{ kind, maker: 'x', file: `parts/${kind}/x.yaml`, data: { maker: 'X', sources: [{ id: 'a', title: 'Abc', kind: 'community' }], parts: [{ id: 'one', name: 'One', summary: 's', sources: ['a'], ...over }] } }];
  const msgs = (files) => partProblems(files, new Set()).map((x) => x.msg);
  assert.ok(msgs(part('accessories', {})).some((m) => /needs a group/.test(m)));
  assert.ok(msgs(part('hotends', { group: 'other' })).some((m) => /does not belong to hotends/.test(m)));
  assert.ok(msgs(part('boards', { group: 'probes' })).some((m) => /does not belong to boards/.test(m)));
  assert.ok(!msgs(part('boards', { group: 'add-ons' })).some((m) => /does not belong/.test(m)));
  const software = [{ name: 'App', url: 'https://example.org/', by: 'community', state: 'old' }];
  const api = buildApi({ history: false, designs: null, partFiles: part('accessories', { group: 'probes', software }) });
  assert.deepEqual(checkApi(api.files), []);
  const [p] = api.files.get('parts.json').parts;
  assert.deepEqual([p.kind, p.group, p.software, p.picture], ['accessories', 'probes', software, null]);
});

test('drivers: designs, and lineage across kinds, both ways', () => {
  const src = [{ id: 'a', title: 'Abc', kind: 'community' }];
  const file = (kind, id, over) => ({ kind, maker: 'x', file: `parts/${kind}/x.yaml`, data: { maker: 'X', sources: src, parts: [{ id, name: id, summary: 's', sources: ['a'], ...over }] } });
  const partFiles = [file('drivers', 'chip'), file('boards', 'board', { based_on: [{ name: 'Chip', part: 'drivers/x/chip', sources: ['a'] }] })];
  assert.deepEqual(partProblems(partFiles, new Set()), []);
  const api = buildApi({ history: false, partFiles, designs: doc(design({ parts: ['drivers/x/chip'] })) });
  assert.deepEqual(checkApi(api.files), []);
  const [a, b] = ['drivers/x/chip', 'boards/x/board'].map((k) => api.files.get('parts.json').parts.find((p) => p.key === k));
  assert.equal(a.led_to[0].part, 'boards/x/board');
  assert.equal(b.based_on[0].part, 'drivers/x/chip');
  assert.equal(a.designs.length, 1);
});

test('designs: the versions a board was sold in are checked and reach the API', () => {
  const versions = [{ id: '5XC', name: '5XC', about: 'Five drivers, connectors soldered on', picture: 'x/one/view/5XC.webp' }, { id: 'bare', name: 'Bare board', about: 'No parts' }];
  const version_sources = [{ title: 'Shop page', url: 'https://example.org/shop' }];
  assert.deepEqual(designProblems(doc(design({ versions, version_sources })), keys), []);
  const found = (over, re) => { const msgs = designProblems(doc(design({ versions, version_sources, ...over })), keys); assert.ok(msgs.some((m) => re.test(m)), `${re} in ${JSON.stringify(msgs)}`); };
  found({ versions: [] }, /at least one version/);
  found({ versions: [versions[0], versions[0]] }, /listed twice/);
  found({ versions: [{ ...versions[1], id: 'a b' }] }, /letters, digits or -/);
  found({ versions: [{ ...versions[1], about: 'x'.repeat(81) }] }, /at most 80/);
  found({ versions: [{ ...versions[1], picture: '../a.webp' }] }, /path below base/);
  found({ versions: [{ ...versions[1], leave_out: [] }] }, /unknown field leave_out/);
  found({ version_sources: undefined }, /need version_sources/);
  found({ version_sources: [{ title: 'Shop', url: 'http://example.org/' }] }, /https url/);
  const real = 'boards/printrbot/printrboard';
  const api = buildApi({ history: false, designs: doc(design({ parts: [real], versions, version_sources }), design({ id: 'x/two', parts: [real] })) });
  assert.deepEqual(checkApi(api.files), []);
  const [one, two] = api.files.get('parts.json').parts.find((p) => p.key === real).designs;
  assert.deepEqual(one.versions.map((v) => [v.id, v.picture]), [['5XC', 'https://example.org/boards/x/one/view/5XC.webp'], ['bare', null]]);
  assert.deepEqual(one.version_sources, version_sources);
  assert.equal(two.versions, undefined);
});
