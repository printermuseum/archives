#!/usr/bin/env node
// Measures CAD so a reviewer can compare it with the real machine: overall size, bodies, the largest parts, and what
// the page says about the machine. Prints Markdown.
//   node tools/cad-report.mjs FILE.sc|FILE.step ...
//   node tools/cad-report.mjs --since COMMIT        (every .sc and STEP file changed under brands/)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, loadAll, rel } from './lib/data.mjs';

const mm = (n) => (Math.round(n * 100) / 100).toLocaleString('en', { useGrouping: false });
const plain = (s) => String(s ?? '').replace(/[|`<>\r\n]/g, ' ').slice(0, 60);
const shown = (f) => plain(f?.display ?? (typeof f?.value === 'object' ? Object.values(f.value || {}).join(' × ') : f?.value) ?? f?.values?.map((v) => v.display ?? v.value).join(' or '));

/** Sizes from solidcraft-cli's eval JSON. */
export function measure(d) {
  const bodies = (d.bodies || []).filter((b) => b.bbox);
  const span = (list) => [0, 1, 2].map((i) => Math.max(...list.map((b) => b.bbox.max[i])) - Math.min(...list.map((b) => b.bbox.min[i])));
  return {
    overall: bodies.length ? span(bodies) : null,
    count: (d.bodies || []).length,
    open: (d.bodies || []).filter((b) => b.closed === false).length,
    largest: bodies.map((b) => ({ name: b.name, size: span([b]) })).sort((a, b) => Math.hypot(...b.size) - Math.hypot(...a.size)).slice(0, 10),
  };
}

export function section(name, m, machine) {
  const out = [`#### \`${name}\``, ''];
  if (!m.overall) return [...out, 'No measurable body in this file.', ''].join('\n');
  out.push(`- Overall: **${m.overall.map(mm).join(' × ')} mm** (X × Y × Z)`, `- Bodies: ${m.count}${m.open ? `, ${m.open} not closed` : ''}`);
  const s = machine?.data.specs || {};
  if (s.footprint) out.push(`- The page's footprint: ${shown(s.footprint)}`);
  if (s.build_volume) out.push(`- The page's build volume: ${shown(s.build_volume)}`);
  out.push('', '<details><summary>Largest parts</summary>', '', '| Part | Size, mm |', '|---|---|', ...m.largest.map((b) => `| ${plain(b.name)} | ${b.size.map(mm).join(' × ')} |`), '', '</details>', '');
  return out.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  let files = args.filter((a) => !a.startsWith('--')).map((f) => path.resolve(f));
  if (args[0] === '--since') {
    const list = execFileSync('git', ['diff', '--name-only', '--diff-filter=AMR', '-z', `${args[1]}...HEAD`, '--', 'brands'], { cwd: ROOT, encoding: 'utf8' });
    files = list.split('\0').filter((f) => /\.(sc|step|stp)$/i.test(f)).map((f) => path.join(ROOT, f));
  }
  const machines = loadAll().flatMap((b) => b.machines);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-'));
  process.env.SOLIDCRAFT_NO_TELEMETRY = '1';
  console.log('### CAD sizes\n\nCompare these with the real machine, the maker\'s drawings and the parts list. [What we check](https://github.com/printermuseum/archives/blob/main/docs/cad.md).\n');
  if (!files.length) console.log('No model or STEP file changed.');
  for (const [i, f] of files.entries()) {
    const json = path.join(tmp, `${i}.json`);
    try {
      execFileSync(process.env.SOLIDCRAFT_CLI || 'solidcraft-cli', ['eval', f, '--quiet', '--allow-errors', '--json-out', json], { stdio: 'ignore', timeout: 20 * 60e3 });
      console.log(section(rel(f), measure(JSON.parse(fs.readFileSync(json, 'utf8'))), machines.find((m) => f.startsWith(m.dir + path.sep))));
    } catch (e) {
      console.log(`#### \`${rel(f)}\`\n\nCould not be opened${e.code === 'ETIMEDOUT' ? ' within 20 minutes' : ''}. Check that the file is whole.\n`);
    }
  }
  fs.rmSync(tmp, { recursive: true });
}
