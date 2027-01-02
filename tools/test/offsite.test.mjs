import test from 'node:test';
import assert from 'node:assert/strict';
import { offsite, packed, rawBase, rawUrl, needsSave, OFFSITE } from '../lib/offsite.mjs';
import { buildApi, checkApi } from '../export.mjs';

const repoUrl = 'https://github.com/example/archives';
const raw = 'https://raw.githubusercontent.com/example/archives/main/';

test('only big files of the listed kinds are served from the repository', () => {
  const big = OFFSITE.minBytes;
  assert.ok(offsite('brands/a/b/files/x.zip', big));
  assert.ok(offsite('brands/a/b/files/X.STP', big));
  assert.ok(!offsite('brands/a/b/files/x.zip', big - 1));
  assert.ok(!offsite('brands/a/b/files/x.pdf', big * 10));
  assert.ok(!offsite('brands/a/b/photos/x.jpg', big * 10));
  assert.ok(offsite('brands/a/b/model/x.sc', big));
  assert.ok(!offsite('brands/a/b/model/x.sc', big, { ...OFFSITE, models: false }));
  assert.ok(!offsite('brands/printrbot/play/model/x.sc', big * 10));
});

test('big STEP files are stored compressed, but not the ones outside links point at', () => {
  assert.ok(packed('brands/a/b/model/x.step', OFFSITE.minBytes));
  assert.ok(!packed('brands/a/b/model/x.step', OFFSITE.minBytes - 1));
  assert.ok(!packed('brands/a/b/model/x.sc', OFFSITE.minBytes));
  assert.ok(!packed('brands/printrbot/play/model/play-complete.step', OFFSITE.minBytes * 10));
});

test('repository addresses come from the repo address and branch, or not at all', () => {
  assert.equal(rawBase(repoUrl, 'main'), raw);
  assert.equal(rawBase('', 'main'), null);
  assert.equal(rawBase('https://example.org/a/b', 'main'), null);
  assert.equal(rawUrl(raw, 'brands/a/files/a #1.zip'), `${raw}brands/a/files/a%20%231.zip`);
  assert.ok(needsSave(`${raw}x.stp`) && !needsSave(`${raw}x.zip`));
});

test('the export links big downloads to the repository and does not copy them; without a repo address it copies', () => {
  const opts = { history: false, siteUrl: 'https://example.org' };
  const moved = (api) => api.files.get('files.json').files.filter((f) => f.download?.startsWith(raw));
  const api = buildApi({ ...opts, repoUrl });
  assert.deepEqual(checkApi(api.files), []);
  assert.equal(api.files.get('index.json').files_url, raw);
  assert.ok(moved(api).length > 0);
  for (const f of moved(api)) assert.equal(f.download_url, f.download);
  // Whatever a build without the repo address copies, and this one does not, is linked in the repository instead.
  const local = buildApi({ ...opts, repoUrl: '' });
  assert.equal(local.files.get('index.json').files_url, null);
  assert.ok(local.files.get('files.json').files.every((f) => !f.download || f.download.startsWith('assets/')));
  const copied = new Set(api.assets.map(([, p]) => p));
  const versions = [...api.files].filter(([p]) => p.startsWith('machines/')).flatMap(([, m]) => m.model.versions || []);
  const linked = new Set([...moved(api), ...api.files.get('community.json').builds.flatMap((b) => b.files), ...versions].map((f) => f.download));
  for (const [, p] of local.assets) if (!copied.has(p)) assert.ok(linked.has(rawUrl(raw, p.slice('assets/'.length))), p);
});

test('"Open in SolidCraft" and the viewer read a model from where its download is', () => {
  const api = buildApi({ history: false, siteUrl: 'https://example.org', repoUrl });
  const versions = [...api.files].filter(([p]) => p.startsWith('machines/')).flatMap(([, m]) => m.model.versions || []);
  const play = versions.filter((v) => v.download.includes('printrbot/play/model/'));
  assert.ok(play.length > 0 && play.every((v) => v.download.startsWith('assets/')));
  assert.ok(versions.some((v) => v.download.startsWith(raw)));
  for (const v of versions) {
    const at = encodeURIComponent(v.download.startsWith(raw) ? v.download : `https://example.org/api/v1/${v.download}`);
    assert.ok(v.open_url.endsWith(`?open=${at}`), v.open_url);
    assert.ok(v.embed_url.endsWith(`&open=${at}`), v.embed_url);
  }
});
