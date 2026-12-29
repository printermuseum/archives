// Hobby electronics: a collection beside the printer parts, in the same shape, with a few fields of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validate, partProblems, samePictures, makeAjv } from '../validate.mjs';
import { buildApi, checkApi } from '../export.mjs';
import { loadElectronics } from '../lib/data.mjs';
import { HOBBYGROUPS, partMd, partsMd, partPath } from '../../site/agents.mjs';

const src = [{ id: 'a', title: 'A page', kind: 'community' }];
const file = (id, over = {}, maker = 'x') => ({ kind: 'electronics', maker, file: `electronics/${maker}.yaml`, data: { maker: 'X', sources: src, parts: [{ id, name: id, group: 'kits', summary: 's', sources: ['a'], ...over }] } });
const msgs = (...files) => partProblems(files, new Set()).map((x) => x.msg);

test('electronics: the data in the archive is valid', () => {
  assert.ok(loadElectronics().length);
  assert.deepEqual(validate({ checkFiles: false }).errors.filter((e) => e.file.startsWith('electronics')), []);
});

test('electronics: facts without a source, revisions out of order, and pictures without a licence are problems', () => {
  assert.deepEqual(msgs(file('one')), []);
  assert.match(msgs(file('one', { facts: [{ label: 'Price', value: '1' }] }))[0], /has no source/);
  assert.match(msgs(file('one', { revisions: [{ name: 'B', date: '2009', sources: ['a'] }, { name: 'A', date: '2008', sources: ['a'] }] }))[0], /oldest first/);
  assert.match(msgs(file('one', { revisions: [{ name: 'A', sources: ['nope'] }] }))[0], /unknown source/);
  assert.match(msgs(file('one', { based_on: [{ name: 'one', part: 'x/one', sources: ['a'] }] }))[0], /names itself/);
  const photo = { licence: 'CC BY-NC 2.0', credit: 'P', url: 'https://example.org/' };
  assert.ok(msgs(file('one', { photo })).some((m) => /not CC0/.test(m)));
  assert.ok(msgs(file('one', { photo })).some((m) => /there is no picture/.test(m)));
});

test('electronics: it is its own list in the API, and links run to and from printer parts', () => {
  const board = { kind: 'boards', maker: 'y', file: 'parts/boards/y.yaml', data: { maker: 'Y', sources: src, parts: [{ id: 'mega', name: 'Mega', summary: 's', sources: ['a'], based_on: [{ name: 'One', part: 'electronics/x/one', sources: ['a'] }] }] } };
  const two = file('two', { came_as: 'kit', based_on: [{ name: 'Mega', part: 'boards/y/mega', sources: ['a'] }], revisions: [{ name: 'v1', date: '2008', sources: ['a'] }] }, 'z');
  assert.deepEqual(msgs(board, file('one'), two), []);
  const api = buildApi({ history: false, designs: null, partFiles: [board], electronicsFiles: [file('one'), two] });
  assert.deepEqual(checkApi(api.files), []);
  assert.deepEqual(api.files.get('parts.json').parts.map((p) => p.key), ['boards/y/mega']);
  const { makers, items } = api.files.get('electronics.json');
  assert.deepEqual(makers.map((m) => [m.id, m.count]), [['x', 1], ['z', 1]]);
  const by = Object.fromEntries(items.map((p) => [p.key, p]));
  assert.equal(by['electronics/x/one'].led_to[0].part, 'boards/y/mega');
  assert.equal(by['electronics/z/two'].based_on[0].part, 'boards/y/mega');
  const md = partMd(by['electronics/z/two'], { site: 'https://e.org', byKey: new Map() });
  assert.match(md, /https:\/\/e\.org\/electronics\/z\/two\//);
  assert.match(md, /parts\/boards\/y\/mega\/index\.md/);
  assert.match(md, /A kit to solder/);
  assert.doesNotMatch(partsMd('X', items, { site: 'https://e.org', byKey: new Map(), hobby: true }), /3D printers/);
  assert.equal(partPath('boards/y/mega'), 'parts/boards/y/mega');
});

test('electronics: every group in the schema has a name on the site', () => {
  const schema = makeAjv().getSchema('https://printermuseum.xyz/schema/electronics.schema.json').schema;
  assert.deepEqual(schema.properties.parts.items.properties.group.enum.toSorted(), Object.keys(HOBBYGROUPS).toSorted());
});

test('electronics: one picture under two names is a problem', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pictures-'));
  for (const [n, s] of [['a-one.jpg', '1'], ['a-two.jpg', '2'], ['b-one.jpg', '1']]) fs.writeFileSync(path.join(dir, n), s);
  assert.deepEqual(samePictures(dir).map(([a, b]) => [a, path.basename(b)]), [['a-one.jpg', 'b-one.jpg']]);
  fs.rmSync(dir, { recursive: true });
});
