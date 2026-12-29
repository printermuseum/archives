#!/usr/bin/env node
// Renders every version of every machine's SolidCraft model: model/<name>.png and .step, next to its .sc
// file. A machine without a moving model (model.viewers) also gets model/<name>.glb, a light copy for the page's own 3D view. The export (tools/export.mjs) then publishes them. Generated files are git-ignored; CI makes
// them on every Pages build.
//   SOLIDCRAFT_CLI=/path/to/solidcraft-cli node tools/render-cad.mjs [--only brand/machine]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { loadAll } from './lib/data.mjs';

const cli = process.env.SOLIDCRAFT_CLI || 'solidcraft-cli';
const LIMIT = 25 * 60 * 1000; // one model that hangs must not hold up the whole build
process.env.SOLIDCRAFT_NO_TELEMETRY = '1'; // inherited by every CLI call below
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
try {
  execFileSync(cli, ['--help'], { stdio: 'ignore' });
} catch {
  console.log(`solidcraft-cli not found (${cli}); skipping CAD renders. CI installs it (see .github/workflows/pages.yml).`);
  process.exit(0);
}
const CACHE = path.join(import.meta.dirname, '..', '.cache', 'cad');
fs.mkdirSync(CACHE, { recursive: true });
// SolidCraft draws the guide paths of wires and belts over everything, also through closed covers. A picture shows the parts only.
const CLEAN = JSON.stringify([{ command: 'browser.visibility', params: { visible: false, folder: 'routes' } }]);
const clean = path.join(CACHE, 'parts-only.json');
fs.writeFileSync(clean, CLEAN);
// Drawn at twice the size, then reduced: at the final size the lines of a fine thread run together into a black rod.
const SIZE = [1600, 1100];
const LOOK = ['--width', String(SIZE[0] * 2), '--height', String(SIZE[1] * 2), '--no-grid', '--no-axes', '--transparent', '--threads'];
// The light copy: fine enough for a screen. Whole-number positions would bend thin sheet metal, so they stay decimal.
const PACK = ['-cc', '-km', '-si', '0.35', '-se', '0.001', '-vpf'];
const gltfpack = path.join(import.meta.dirname, '..', 'node_modules', '.bin', 'gltfpack');
const version = execFileSync(cli, ['--version'], { encoding: 'utf8' });
const used = new Set(['parts-only.json']);
let n = 0;
let reused = 0;
let failed = 0;
for (const b of loadAll()) {
  for (const m of b.machines) {
    if (only && only !== `${b.id}/${m.id}`) continue;
    for (const v of m.data.model?.versions || []) {
      const sc = path.join(m.dir, v.file);
      const base = sc.replace(/\.sc$/, '');
      // A whole printer takes minutes to render, so results are kept by content: the .sc file, the CLI version and the look.
      const key = crypto.createHash('sha256').update(version).update(CLEAN).update(LOOK.join(' ')).update(fs.readFileSync(sc)).update(v.camera ? JSON.stringify(v.camera) : '').digest('hex');
      const kept = (ext) => path.join(CACHE, `${key}.${ext}`);
      used.add(`${key}.png`).add(`${key}.step`);
      try {
        if (!['png', 'step'].every((ext) => fs.existsSync(kept(ext)))) {
          const big = path.join(CACHE, 'big.png');
          execFileSync(cli, ['snapshot', clean, '--in', sc, '--out', big, ...(v.camera ? ['--camera', JSON.stringify(v.camera)] : ['--view', 'iso']), ...LOOK], { stdio: ['ignore', 'ignore', 'inherit'], timeout: LIMIT });
          await sharp(big).resize(...SIZE).png().toFile(`${base}.png`);
          fs.rmSync(big);
          execFileSync(cli, ['run', '--in', sc, '--out', `${base}.step`, '--quiet'], { stdio: 'inherit', timeout: LIMIT });
          for (const ext of ['png', 'step']) fs.copyFileSync(`${base}.${ext}`, kept(ext));
          n++;
          console.log(`rendered ${b.id}/${m.id}: ${v.id}`);
        } else {
          for (const ext of ['png', 'step']) fs.copyFileSync(kept(ext), `${base}.${ext}`);
          reused++;
        }
        if (!m.data.model.viewers?.length) {
          const light = path.join(CACHE, `${crypto.createHash('sha256').update(version).update(CLEAN).update(PACK.join(' ')).update(fs.readFileSync(sc)).digest('hex')}.glb`);
          used.add(path.basename(light));
          if (!fs.existsSync(light)) {
            const full = path.join(CACHE, 'full.glb');
            execFileSync(cli, ['run', clean, '--in', sc, '--out', full, '--quiet'], { stdio: 'inherit', timeout: LIMIT });
            execFileSync(gltfpack, ['-i', full, '-o', light, ...PACK], { stdio: 'inherit' });
            fs.rmSync(full);
            console.log(`light view ${b.id}/${m.id}: ${v.id}, ${(fs.statSync(light).size / 1e6).toFixed(1)} MB`);
          }
          fs.copyFileSync(light, `${base}.glb`);
        }
      } catch (e) {
        failed++;
        console.log(`FAILED   ${b.id}/${m.id} ${v.id}: ${e.message}`);
      }
    }
  }
}
// Drop renders of models that changed or went away.
if (!only) for (const f of fs.readdirSync(CACHE)) if (!used.has(f)) fs.rmSync(path.join(CACHE, f));
console.log(`${n} model(s) rendered, ${reused} unchanged, ${failed} failed.`);
process.exit(failed ? 1 : 0);
