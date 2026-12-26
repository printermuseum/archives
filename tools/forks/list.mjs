#!/usr/bin/env node
// Writes software/projects.yaml: every fork and copy in the organisation, grouped. Groups already set are kept, so a
// project can be moved by hand; new ones are placed by the rules below.   node tools/forks/list.mjs   (needs gh)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import YAML from 'yaml';

const root = path.join(import.meta.dirname, '..', '..');
const file = path.join(root, 'software', 'projects.yaml');
const groups = [
  { id: 'firmware', name: 'Printer firmware' },
  { id: 'maker-firmware', name: "Makers' own firmware and files" },
  { id: 'custom-firmware', name: 'Replacement firmware for one printer' },
  { id: 'klipper', name: 'Klipper add-ons and tools' },
  { id: 'octoprint', name: 'OctoPrint and its plugins' },
  { id: 'slicers', name: 'Slicers' },
  { id: 'control', name: 'Control, monitoring and print farms' },
  { id: 'voron', name: 'Voron and other build-it-yourself designs' },
  { id: 'jubilee', name: 'Jubilee: the machine, its tools and its settings' },
  { id: 'hardware', name: 'Complete printer designs' },
  { id: 'boards', name: 'Control boards and electronics' },
  { id: 'beagle', name: 'BeagleBone boards, capes and their software' },
  { id: 'lights', name: 'Lights, enclosures, air filters and filament scales' },
  { id: 'parts', name: 'Extruders, hotends and other parts' },
  { id: 'resin', name: 'Resin printers' },
  { id: 'tools', name: 'G-code tools, simulators and guides' },
];
const rules = [
  ['octoprint', /^(OctoPrint(?!$)|octoprint|amsbr-|.*OctoprintKlipper|Octolapse|Octoslack|OctoPi$|OctoDash|OctoScreen|octo4a|OctoApp|ArcWelderPlugin|docs\.octoprint|plugins\.octoprint|OctoPrint$)/],
  ['maker-firmware', /^(CR-10-Smart|Ender-|K1_|K2_|Hi_|Kobra$|SV08|BCN3DS|Ultimaker2?Marlin|QIDITECH|Snapmaker2|Prusa-Firmware|Printrhub|Printrbot-Marlin|bq-Marlin|ultimachine-Marlin|alephobjects-Marlin|lulzbot3d-Marlin|Repetier-Firmware$|G3Firmware|MightyBoardF|M2$|bigtreetech-klipper|Klipper-for-MKS|Mks-Robin|printrboard|reprappro-Firm|reprappro-Marlin)/],
  ['custom-firmware', /^(ADVi3pp|Creality-Helper|Ender3V2S1|ff5m|flashforge_|zmod|X1Plus|OpenNept|Rinkhals|Marlin-Ai3M|Klipper-Flsun|Sovol-SV06|MarlinFirmware|Jyers|CR6Comm|CR-6-t|Repetier-Firmware-4|Sailfish|drunken-)/],
  ['slicers', /(Slicer|slicer)(?!.*OctoPrint)|^(Bambu|Creality[PC]|Cura|cura|QIDIS|Orca|Luban|LegacyCura|daid-Cura|alephobjects-Cura|Slic3r|slic3r|MatterSlice|MatterControl|Miracle|SFACT|skeinforge|mandoline|Uranium|lib|pynest|fdm_mat|grid-apps|arc-overhang)/],
  ['jubilee', /jubilee/i],
  ['voron', /^(Voron(?!.*klipper)|BoxTurtle|Enraged|Quickdraw|LDO|VzBoT)/],
  ['boards', /^(RAMBo|Archim|Einsy|Duet-2-H|EBB|SKR|BIGTREETECH-|CB1|FYSETC-|Manta)/],
  ['hardware', /^(LulzBot-|printrbotdesigns|prusa-i3-heph|kossel|mendel|Mendel90|NopSCAD|OpenSpool|prusaowners)/],
  ['firmware', /^(Marlin$|Configurations|MarlinDoc|AutoBuild|marlin-config|.*-Marlin|klipper$|kalico|danger-klipper|dmbutyugin|RepRapF|ghent360|RepetierF|Smoothie|Sprinter|Teacup|triffid|Tonokip|firmware$|redeem|Refactor|FluidNC|g2$|TinyG|grbl|gnea|beagleg|Duet3E|step-daemon|LiquidTWI2|ArduinoAddons)/],
  ['klipper', /[Kk]lipp|^(moonraker-timelapse|AFC|cartographer|Demon|Desuuuu|Happy-Hare|katapult|kiauh|prind|mainsail-config|fluidd-config|sonar|crowsnest|moonraker$|moontest)/],
  ['control', /^(mainsail|MainsailOS|docs$|fluidd|Fluidd|mooncord|moonraker|mobileraker|obico|Duet(?!-2)|dwc2|ESP3D|MKS-|BIGTREETECH-T|fdm-monster|OctoFarm|Printrun|ReplicatorG|jetty840|host$|conveyor|s3g|Prusa-(Link|Connect)|ha-bambulab|OpenBambu|Spoolman|printer-monitor|toggle|elegoo-link|step)/],
];
// A printer maker's own account holds its firmware and files, unless the name says slicer, board or parts.
const makers = /^(ANYCUBIC-3D|Geeetech3D|elegooofficial|Snapmaker|bambulab|CrealityOfficial|garychen99|FlashForge|WEEDO3DTECH|weedo3d|Raise3D|QIDITECH|Sovol3d|ArtilleryDD|ANKER)\//i;
const byMaker = [['slicers', /slic|luban(?!-)|PhotonWorkshop|cura|orca|BambuStudio/i], ['boards', /Spark-E3|Diagram/], ['resin', /^(Jupiter|Mars\d*|GOO)$/]];
// A board maker's own account holds boards, unless the name says firmware, hotend or slicer.
const boardMakers = /^(bigtreetech|FYSETC|makerbase-mks|Duet3D|ultimachine|MotorDynamicsLab|synthetos|Smoothieware|Traumflug|unrepentantgeek|Creality3DPrinting|intelligent-agent|Panucatt|StephS)\//i;
const byBoard = [['klipper', /klipp/i], ['slicers', /slic|cura/i], ['firmware', /^(RepRapFirmware|Smoothieware|TinyG|g2|redeem|Marlin)$/i], ['maker-firmware', /marlin|firmware|fw\b/i], ['parts', /extruder|hot-?end|H2V|filament|smart-?effector|probe|sensor/i]];
const placed = (list, r) => list.find(([, re]) => re.test(r))?.[0];
const wanted = (r, source) => (boardMakers.test(source) ? placed(byBoard, r) || 'boards' : /^(reprappro|Aus3D)\//i.test(source) ? placed(rules, r) || 'hardware' : makers.test(source) ? byMaker.find(([, re]) => re.test(r))?.[0] || 'maker-firmware' : rules.find(([, re]) => re.test(r))?.[0] || 'tools');

const old = fs.existsSync(file) ? new Map(YAML.parse(fs.readFileSync(file, 'utf8')).projects.map((p) => [p.name, p])) : new Map();
const copies = new Map(fs.readFileSync(path.join(root, 'mirrors/forks/copies.tsv'), 'utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split('\t')).map(([source, name]) => [name, source]));
const repos = JSON.parse(execFileSync('gh', ['repo', 'list', 'printermuseum', '--limit', '5000', '--visibility', 'public', '--json', 'name,isFork,description,licenseInfo,parent'], { encoding: 'utf8', maxBuffer: 1 << 26 }));
const projects = [];
for (const r of repos) {
  const source = r.isFork ? `${r.parent.owner.login}/${r.parent.name}` : copies.get(r.name);
  if (!source) continue;
  const p = { name: r.name, group: old.get(r.name)?.group || wanted(r.name, source), url: `https://github.com/printermuseum/${r.name}`, source, source_url: source.includes('://') ? source : `https://github.com/${source}` };
  if (source.includes('://')) p.source = source.replace('https://', '');
  const d = (r.description || '').replace(/\s+/g, ' ').replace(/:[a-z_]+:|\p{Extended_Pictographic}\uFE0F?/gu, '').trim();
  if (d) p.description = d;
  if (r.licenseInfo?.key && r.licenseInfo.key !== 'other') p.licence = r.licenseInfo.key === 'other' ? 'other' : r.licenseInfo.key.toUpperCase();
  if (r.licenseInfo?.key === 'other') p.licence = "the project's own licence file";
  projects.push(p);
}
projects.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, `# Written by tools/forks/list.mjs. You can change a project's group by hand; it is kept.\n${YAML.stringify({ groups, projects }, { lineWidth: 0 })}`);
for (const g of groups) { const l = projects.filter((p) => p.group === g.id); console.log(`${g.name} (${l.length}): ${l.map((p) => p.name).join(', ')}`); }
