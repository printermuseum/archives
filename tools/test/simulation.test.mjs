import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { simulationProblems } from '../validate.mjs';

const glb = (json) => { const j = Buffer.from(JSON.stringify(json)), h = Buffer.alloc(20); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + j.length, 8); h.writeUInt32LE(j.length, 12); h.write('JSON', 16); return Buffer.concat([h, j]); };
function make(gcode = 'G28\n') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sim-')), p = path.join(d, 'prints', 'cube');
  fs.mkdirSync(p, { recursive: true });
  fs.writeFileSync(path.join(d, 'model.glb.gz'), gzipSync(glb({ asset: { version: '2.0' } })));
  for (const n of ['motion.json', 'machine.json']) fs.writeFileSync(path.join(d, n), '{}');
  fs.writeFileSync(path.join(p, 'sim.json'), '{}');
  fs.writeFileSync(path.join(p, 'run.json.gz'), gzipSync('{}'));
  fs.writeFileSync(path.join(p, 'print.gcode.gz'), gzipSync(gcode));
  return d;
}

test('a complete simulation passes, and so does a printer without one', () => {
  assert.deepEqual(simulationProblems(make()), []);
  assert.deepEqual(simulationProblems('/nowhere'), []);
});
test('a local path or email inside packed G-code is found', () => {
  assert.match(simulationProblems(make('; from /home/' + 'someone/cube.stl\n'))[0].msg, /local path/);
  assert.match(simulationProblems(make('; by someone' + '@example.com\n'))[0].msg, /email/);
});
test('missing and broken files are named', () => {
  const d = make();
  fs.rmSync(path.join(d, 'motion.json')); fs.writeFileSync(path.join(d, 'machine.json'), '{'); fs.writeFileSync(path.join(d, 'model.glb.gz'), 'x');
  const msgs = simulationProblems(d).map((x) => x.msg).join('\n');
  assert.match(msgs, /motion\.json is missing/); assert.match(msgs, /not valid JSON/); assert.match(msgs, /cannot be unpacked/);
});
