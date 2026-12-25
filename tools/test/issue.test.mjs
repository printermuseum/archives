import test from 'node:test';
import assert from 'node:assert/strict';
import { titleFor, progress, findMachine, parseForm, report, draftMachine, pageKey } from '../issue-check.mjs';

const body = `### Brand

Printrbot

### Model

Simple Metal

### Other names

_No response_

### Released

2014

### Discontinued

_No response_

### Kinematics

Cartesian, bed on Y

### Build volume (mm)

150 x 150 x 150

### Other stock specs

bed: unheated

### Sources

https://en.wikipedia.org/wiki/Printrbot
https://makezine.com/review/review-printrbot-simple-metal-3d-printer/

### Files you have

_No response_

### Photos

_No response_

### Checks

- [X] The data describes the machine as it shipped (stock), not a modded unit.
`;

test('parseForm reads labels and empty answers', () => {
  const f = parseForm(body);
  assert.equal(f.Brand, 'Printrbot');
  assert.equal(f['Other names'], '');
  assert.equal(f.Kinematics, 'Cartesian, bed on Y');
});

test('draft machine passes the schema and picks up sources', () => {
  const d = draftMachine(parseForm(body));
  assert.equal(d.path, 'brands/printrbot/simple-metal/machine.yaml');
  assert.deepEqual(d.data.specs.build_volume.value, { x: 150, y: 150, z: 150 });
  assert.equal(d.data.sources.length, 2);
  assert.equal(d.data.released.value, 2014);
});

test('report says ready, and lists what would help', () => {
  const r = report({ body, labels: ['new-machine'] });
  assert.equal(r.ready, true);
  assert.match(r.text, /passes the schema/);
  assert.match(r.text, /Would help:.*Files you have/);
});

test('missing required fields are listed', () => {
  const r = report({ body: '### Brand\n\nPrintrbot\n\n### Model\n\n_No response_', labels: ['new-machine'] });
  assert.equal(r.ready, false);
  assert.deepEqual(r.missing, ['Model', 'Kinematics', 'Sources']);
});

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { RULES } from '../issue-check.mjs';
import { ROOT } from '../lib/data.mjs';

test('issue forms are well-formed and match the bot rules', () => {
  const dir = path.join(ROOT, '.github', 'ISSUE_TEMPLATE');
  const forms = fs.readdirSync(dir).filter((n) => /^\d-.*\.yml$/.test(n)).map((n) => YAML.parse(fs.readFileSync(path.join(dir, n), 'utf8')));
  const allowed = new Set(['label', 'description', 'placeholder', 'options', 'value', 'multiple']);
  for (const f of forms) {
    for (const item of f.body) {
      for (const k of Object.keys(item.attributes || {})) assert.ok(allowed.has(k), `${f.name}: ${item.id} has a stray attribute "${k}" (an unquoted comma?)`);
      // GitHub reads forms as YAML 1.1, where a bare Yes or No is a boolean, and rejects the whole form.
      const options = item.type === 'dropdown' ? item.attributes.options : [];
      for (const o of options) assert.ok(typeof o === 'string' && (o.match(/\(/g) || []).length === (o.match(/\)/g) || []).length, `${f.name}: broken option "${o}"`);
      assert.equal(new Set(options).size, options.length, `${f.name}: ${item.id} lists an option twice`);
    }
  }
  for (const [label, rule] of Object.entries(RULES)) {
    const form = forms.find((f) => f.labels.includes(label));
    assert.ok(form, `no form carries the label ${label}`);
    const labels = form.body.map((i) => i.attributes?.label).filter(Boolean);
    for (const k of [...rule.required, ...rule.wanted]) assert.ok(labels.includes(k), `${label}: the bot expects a field "${k}" the form lacks`);
  }
});

test('an issue without labels is recognised by its headings', () => {
  const fix = report({ body: '### Page\n\nhttps://printermuseum.xyz/printrbot/simple-pro/\n\n### What is wrong\n\nBed\n\n### How do you know?\n\nhttps://example.com', labels: [] });
  assert.equal(fix.kind, 'fix-fact');
  assert.equal(fix.ready, true);
  assert.match(fix.text, /brands\/printrbot\/simple-pro\//);
  assert.equal(report({ body, labels: [] }).kind, 'new-machine');
  const ask = report({ body: '### Brand\n\nPrintrbot\n\n### Model\n\nSimple Pro', labels: [] });
  assert.equal(ask.kind, 'request');
  assert.match(ask.text, /The page:/);
  assert.equal(report({ body: 'hello', labels: [] }).kind, undefined);
});

test('unofficial CAD needs its basis and checked sizes', () => {
  const cad = (who) => `### Machine\n\nprintrbot/play\n\n### Who drew it?\n\n${who}\n\n### Files\n\nx.step\n\n### What it covers\n\nall\n\n### Licence\n\nCC0-1.0\n\n### Where it came from\n\nmy own work`;
  assert.deepEqual(report({ body: cad('I did (unofficial)'), labels: ['add-cad'] }).missing, ['How the sizes were found', 'Checked sizes']);
  assert.equal(report({ body: cad('The maker (official)'), labels: ['add-cad'] }).ready, true);
});

test('the reply cannot ping people or inject HTML', () => {
  const r = report({ body: '### Page\n\n@someone <img src=x>\n\n### What is wrong\n\nx\n\n### How do you know?\n\ny', labels: ['fix-fact'] });
  assert.doesNotMatch(r.text, /@someone|<img/);
});

test('page addresses become keys', () => {
  for (const s of ['https://printermuseum.xyz/voron/v2-4/', 'voron/v2-4', 'https://printermuseum.xyz/voron/v2-4/index.md', 'https://printermuseum.github.io/archives/voron/v2-4/#s3']) assert.equal(pageKey(s), 'voron/v2-4');
});

test('an untouched form title is made from the answers, a written one is kept', () => {
  const f = { Brand: 'Trideo', Model: 'Printbox Max\nsecond line' };
  for (const now of ['[request] <Brand> <Model>', '[request] ', '[request]', '']) assert.equal(titleFor(f, 'request', now), '[request] Trideo Printbox Max');
  assert.equal(titleFor(f, 'request', '[request] My old printer'), '');
  assert.equal(titleFor({ Page: 'https://printermuseum.xyz/printrbot/play/', 'What is wrong': 'Build volume' }, 'fix-fact', '[fix] <Printer>: <what is wrong>'), '[fix] printrbot/play: Build volume');
  assert.equal(titleFor({ Brand: '', Model: '' }, 'request', '[request] <Brand> <Model>'), '');
});

test('a request for a printer we have shows what its page has and what is wanted, and says it stays open', () => {
  const r = report({ body: '### Brand\n\nPrintrbot\n\n### Model\n\nSimple metal\n', labels: ['request'], title: '[request]' });
  assert.match(r.text, /printermuseum\.xyz\/printrbot\/simple-metal\//);
  assert.match(r.text, /- \[x\] A page with its history/);
  assert.match(r.text, /stays open until/);
  assert.equal(findMachine({ machines: [{ id: 'printbox-max', data: { name: 'PrintBox Max' } }] }, 'Print Box MAX').id, 'printbox-max');
  const p = progress({ data: { specs: {}, released: { value: 2015, confidence: 'needs-source' } } });
  assert.equal(p.filter(([, done]) => done).length, 1);
  assert.ok(p.some(([what]) => /to check released/.test(what)));
});
