// node --test tools/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../validate.mjs';
import { buildApi, checkApi } from '../export.mjs';
import { loadCommunity } from '../lib/data.mjs';

const errors = (community) => validate({ brands: [], community, checkFiles: false, designs: null }).errors.map((e) => e.msg);
const one = () => structuredClone(loadCommunity().filter((c) => c.id === 'micro-kossel'));

test('community builds: unknown sources, unknown machines and a wrong id are errors', () => {
  const c = one();
  c[0].data.facts[0].sources = ['nope'];
  c[0].data.based_on[0].machine = 'nobody/nothing';
  c[0].data.id = 'other';
  const found = errors(c);
  for (const re of [/unknown source "nope"/, /based_on "nobody\/nothing" has no page/, /must match the file name/]) assert.ok(found.some((m) => re.test(m)), `${re} in ${JSON.stringify(found)}`);
});

test('a community build is exported on its own, and never as a machine, a timeline event or a count', () => {
  const api = buildApi({ history: false });
  const without = buildApi({ history: false, community: [] });
  assert.deepEqual(checkApi(api.files), []);
  const builds = api.files.get('community.json').builds;
  assert.ok(builds.some((b) => b.id === 'micro-kossel'));
  for (const name of ['timeline.json', 'compare.json', 'files.json']) {
    const bare = (x) => ({ ...x.files.get(name), generated: null });
    assert.deepEqual(bare(api), bare(without), name);
  }
  const index = api.files.get('index.json');
  assert.deepEqual(index.counts, without.files.get('index.json').counts);
  assert.ok(builds.every((b) => !index.machines.some((m) => m.id === b.id)));
});
