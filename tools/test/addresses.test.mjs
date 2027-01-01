import test from 'node:test';
import assert from 'node:assert/strict';
import { addAddresses, loadSites } from '../lib/data.mjs';

const list = { one: 'https://example.org/one/' };
const add = (model) => addAddresses({ model }, list).model;

test('a model, a recorded print and a guide get their address from the list', () => {
  const m = add({ viewers: [{ site: 'one', model: 'a' }, { site: 'one', sim: 'b' }], guides: [{ site: 'one', name: 'c', steps: 3 }] });
  assert.deepEqual(m.viewers.map((v) => v.url), ['https://example.org/one/view/?model=a&embed=1', 'https://example.org/one/view/?sim=b&embed=1']);
  assert.equal(m.guides[0].url, 'https://example.org/one/guides/c/');
});
test('a viewer on another site keeps its own address, and an unknown site gets none', () => {
  const m = add({ viewers: [{ url: 'https://example.com/x' }, { site: 'gone', model: 'a' }] });
  assert.deepEqual(m.viewers.map((v) => v.url), ['https://example.com/x', undefined]);
});
test('every address in the list is https and ends with a slash', () => {
  for (const u of Object.values(loadSites())) assert.match(u, /^https:\/\/.+\/$/);
});
