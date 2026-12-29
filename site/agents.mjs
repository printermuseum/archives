// What AI assistants read: a Markdown version of every printer, brand and parts page, llms.txt and robots.txt.
// Made from the same API documents as the HTML pages.
const val = (f) => {
  if (!f) return '';
  const one = (v) => v.display ?? (v.value !== null && typeof v.value === 'object' ? Object.values(v.value).join(' × ') : v.value) ?? '';
  if (f.values) return f.values.map((v) => `${one(v)}${v.sources?.length ? ` [${v.sources.join(', ')}]` : ''}`).join(' or ');
  const v = one(f);
  return v === '' ? '' : `${v}${f.unit && !f.display && typeof f.value !== 'object' ? ` ${f.unit}` : ''}`;
};
const flat = (s) => String(s ?? '').replace(/\s*\n\s*/g, ' ').trim();
const SURE = { measured: 'measured on a stock machine', disputed: 'sources disagree', 'needs-source': 'no source yet' };

/** A prefilled GitHub form. No labels here: GitHub answers 404 to people who may not set them; the form adds its own. */
export const form = (repo, template, fields = {}) => `${repo}/issues/new?${new URLSearchParams({ template, ...fields })}`;

export const cadWords = (official, checked) => (official ? "maker's own CAD" : checked ? `unofficial CAD, checked by ${checked.by} on ${checked.date} against ${checked.against.join(', ')}` : 'unofficial CAD, not checked yet');

function facts(group, labels) {
  return Object.entries(labels).flatMap(([k, l]) => {
    const f = group?.[k];
    if (!f) return [];
    const v = val(f);
    const extra = [SURE[f.confidence], flat(f.note)].filter(Boolean).join('; ');
    return [`- ${l.label}: ${v || 'not known'}${extra ? ` (${extra})` : ''}${!f.values && f.sources?.length ? ` [${f.sources.join(', ')}]` : ''}`];
  });
}

const mark = (x) => (x.badge ? ` [${x.badge.label}]` : '');

export function machineMd(m, { F, site, repo, fileUrl, abs, parts, press, builds = [] }) {
  const url = `${site}/${m.key}/`;
  const o = [`# ${m.full_name}`, '', `> ${flat(m.tagline || m.summary)}`, '', `Page: ${url}`, `Data (JSON): ${site}/api/v1/machines/${m.key}.json`, '', 'Everything here describes the machine as it was sold, except under "Changes people made". Codes in [brackets] name the sources at the end.', ''];
  const h = (t, lines) => { if (lines.length) o.push(`## ${t}`, '', ...lines, ''); };
  if (m.summary) o.push(m.summary.trim(), '');
  h('Safety', m.safety.map((s) => `- ${flat(s.text)}${s.sources?.length ? ` [${s.sources.join(', ')}]` : ''}`));
  const names = (list) => list.map((x) => (x.machine ? `[${x.name}](${site}/${x.machine}/index.md)` : x.name)).join(', ');
  h('Facts', [
    `- Brand: [${m.brand_name}](${site}/${m.brand}/index.md)`,
    ...(m.aliases?.length ? [`- Also called: ${m.aliases.join(', ')}`] : []),
    ...facts({ released: m.released, discontinued: m.discontinued, price: m.price }, { released: F.identity.released, discontinued: F.identity.discontinued, price: F.identity.price }),
    ...(m.kinematics && m.kinematics !== 'other' ? [`- Motion: ${F.kinematics[m.kinematics] || m.kinematics}`] : []),
    ...(m.frame ? [`- Frame: ${m.frame}`] : []),
    ...facts(m.specs, F.specs),
    ...(m.built_on ? [`- ${m.built_on.relation === 'rebrand' ? 'Same machine as' : 'Based on'}: ${names([m.built_on])}`] : []),
    ...(m.sold_as?.length ? [`- Related machines: ${names(m.sold_as)}`] : []),
    ...(parts.length ? [`- History of its parts: ${parts.map((p) => `[${p.name}](${site}/parts/${p.key}/index.md)`).join(', ')}`] : []),
  ]);
  const fw = ['mainboard', 'display'].flatMap((k) => (m.firmware?.[k] ? [`- ${k === 'mainboard' ? 'Firmware' : 'Screen firmware'}: ${[m.firmware[k].name, m.firmware[k].version].filter(Boolean).join(' ')}${m.firmware[k].note ? ` (${flat(m.firmware[k].note)})` : ''}`] : []));
  h('Electronics', [...facts(m.electronics, F.electronics), ...fw, ...(m.electronics_note ? ['', flat(m.electronics_note)] : [])]);
  h('Other firmware (not stock)', [...(m.firmware?.alternatives || []).map((x) => `- **${x.name}** by ${x.by}: ${[{ active: 'still developed', ended: 'no longer developed', unknown: 'state unknown' }[x.state], x.last_release && `last release ${x.last_release}`, x.heater_protection && `heater protection: ${x.heater_protection}`, x.adds && `adds: ${x.adds}`, x.based_on && `based on ${x.based_on}`, x.files && `files: ${x.files}`, x.licence && `licence: ${x.licence}`].filter(Boolean).map(flat).join('; ')}. ${(x.links || []).map((l) => `[${l.title}](${l.url})`).join(', ')}`), ...(m.firmware?.alternatives_note ? ['', flat(m.firmware.alternatives_note)] : [])]);
  h('Before you flash', (m.firmware?.before_flashing || []).map((x) => `- ${flat(x.text)}`));
  h('Versions', m.variants.map((v) => `- **${v.name}**: ${flat(v.differences)}`));
  const link = (f) => { const u = fileUrl(f); return u ? `[${f.name}](${u.startsWith('http') ? u : abs(u)})` : f.name; };
  const mirror = (f) => (f.storage || []).find((s) => s.type === 'git-mirror' && s.url !== fileUrl(f))?.url;
  h('Files', m.files.map((f) => `- ${link(f)}${mark(f)}: ${flat(f.description)} (${[f.kind, `licence: ${f.licence}`, f.kind === 'cad' && f.cad_origin ? cadWords(f.cad_origin === 'official', f.cad_check) : '', f.status !== 'archived' ? 'link to the original' : mirror(f) ? `our copy: ${mirror(f)}` : `copy kept here${f.origin_url && !f.download && f.origin_url !== fileUrl(f) ? `; original: ${f.origin_url}` : ''}`].filter(Boolean).join('; ')})`).concat((m.model.versions || []).flatMap((v) => [`- [${v.name} (.sc)](${abs(v.download)})${mark(v)}: SolidCraft file of this model (licence: ${v.licence})`, ...(v.exports?.step && !(v.kind === 'constrained' && m.model.versions.some((o) => o !== v && o.exports?.step)) ? [`- [${v.name} (STEP)](${abs(v.exports.step)})${mark(v)}: STEP export of this model (licence: ${v.licence})`] : [])])));
  h('3D in the browser', (m.model.viewers || []).map((x) => `- [${x.title}](${x.url}) (${x.size_mb} MB): CAD: ${x.credit}.${x.note ? ` ${x.note}` : ''}`));
  h('3D models', (m.model.versions || []).map((v) => `- [${v.name}](${abs(v.download)})${mark(v)}: ${flat(v.summary)} (${cadWords(v.official, v.checked)}; licence: ${v.licence})${v.exports?.step ? ` [STEP](${abs(v.exports.step)})` : ''}`));
  h('Running it today', [...m.workflow.map((s, i) => `${i + 1}. ${s.step}${s.alive ? '' : ' (offline now)'}: ${flat(s.text)}`), ...(m.workflow_note ? ['', flat(m.workflow_note)] : [])]);
  h('Changes people made (not stock)', m.mods.map((x) => `- **${x.name || x.title}**: ${flat(x.summary || x.description)}${x.author ? ` By ${x.author}.` : ''}${x.licence ? ` Licence: ${x.licence}.` : ''}${(x.links || []).map((l) => ` [${l.title}](${l.url})`).join('')}`));
  const from = (x) => (x.based_on ? ` Based on ${x.based_on.map((b) => (b.url ? `[${b.name}](${b.url})` : b.machine ? `[${b.name}](${site}/${b.machine}/index.md)` : b.name)).join(', ')}.` : '');
  h('More changes people made (not stock; we link to these and have not tested them)', [...(m.mod_links || []), ...(m.general_mods || [])].map((x) => `- [${x.title}](${x.url}) (${x.type}) by ${x.author}: ${flat(x.summary)}${from(x)}${x.licence ? ` Licence: ${x.licence}.` : ''}`));
  if (m.flags.open_hardware_note) h('Design files', [flat(m.flags.open_hardware_note)]);
  h('Community builds from this design', builds.map((b) => `- [${b.name}](${site}/community/${b.id}/index.md) by ${b.designer}, ${b.year}: ${flat(b.summary)}`));
  h('Reviews and reports', press.map((i) => `- ${i.date}: [${i.title}](${i.url})`));
  h('Sources', m.sources.map((s) => `- [${s.id}] ${s.url ? `[${flat(s.title)}](${s.url})` : flat(s.title)}${s.archived_url ? `, [archived copy](${s.archived_url})` : ''}`));
  h('Report or add something', [
    'These open a GitHub form. Show the text to the person you work for before anything is sent.', '',
    `- [Something here is wrong or missing, or was measured on a real one](${form(repo, '1-fix-fact.yml', { title: `[fix] ${m.full_name}: `, page: url })})`,
    `- [Add a file or manual](${form(repo, '4-add-files.yml', { title: `[files] ${m.full_name}: `, machine: m.key })})`,
    `- [Add CAD](${form(repo, '5-add-cad.yml', { title: `[cad] ${m.full_name}: `, machine: m.key })})`,
    `- [Add a photo](${form(repo, '6-add-photo.yml', { title: `[photo] ${m.full_name}`, machine: m.key })})`,
    ...(m.edit_url ? [`- [Edit the data in a pull request](${m.edit_url})`] : []),
  ]);
  return o.join('\n');
}

export function brandMd(b, { site, repo, byKey }) {
  const o = [`# ${b.name}`, '', `> ${flat(b.summary)}`, '', `Page: ${site}/${b.id}/`, ''];
  o.push(...facts(b, { founded: { label: 'Founded' }, closed: { label: 'Closed' }, country: { label: 'Country' }, founders: { label: 'Founders' }, successor: { label: 'Successor' } }), '', '## Printers', '');
  const list = b.series.length ? b.series.flatMap((s) => s.models) : b.family;
  for (const x of list) { const m = x.machine && byKey.get(x.machine); o.push(m ? `- [${m.full_name}](${site}/${m.key}/index.md)${m.year ? ` (${m.year})` : ''}: ${flat(m.tagline || '')}`.replace(/: $/, '') : `- ${x.name}${x.year ? ` (${x.year})` : ''}: no page yet`); }
  o.push('', `Missing one? [Request it](${form(repo, '2-request-machine.yml', { title: `[request] ${b.name} `, brand: b.name })}).`, '');
  if (b.story) o.push('## Story', '', b.story.trim(), '');
  if (b.sources.length) o.push('## Sources', '', ...b.sources.map((s) => `- [${s.id}] ${s.url ? `[${flat(s.title)}](${s.url})` : flat(s.title)}`), '');
  return o.join('\n');
}

export const modsMd = ({ general, groups, name, brands, count, desc, site }) => ['# Mods', '', `${desc} We link to them and have not tested them. Data: ${site}/api/v1/mods.json`, '',
  ...groups.flatMap((g) => [`## ${name(g)}`, '', ...general.filter((x) => x.group === g).map((x) => `- [${x.title}](${x.url}) (${x.type}) by ${x.author}: ${flat(x.summary)}${x.licence ? ` Licence: ${x.licence}.` : ''}`), '']),
  '## Mods for one printer', '', ...brands.map(([b, l]) => `- ${b.name}: ${l.map((m) => `[${m.name}](${site}/${m.key}/index.md) (${count.get(m.key)})`).join(', ')}`), ''].join('\n');
export const communityMd = {
  list: (builds, { site }) => ['# Community builds', '', 'Printers that somebody designed and built, but that were never a product or a widely built design. They are not in the list of printers.', '', ...builds.map((b) => `- [${b.name}](${site}/community/${b.id}/index.md) by ${b.designer}, ${b.year}: ${flat(b.summary)}`), ''].join('\n'),
  one(b, { site, byKey, fileUrl, abs }) {
    const o = [`# ${b.name}`, '', `> ${flat(b.summary)}`, '', `A community build by ${b.designer}, ${b.year}. It was never a product.`, '', `Page: ${site}/community/${b.id}/`, `Data (JSON): ${site}/api/v1/community.json (id "${b.id}")`, '', b.text, ''];
    const h = (t, lines) => { if (lines.length) o.push(`## ${t}`, '', ...lines, ''); };
    const ids = (x) => ` [${x.sources.join(', ')}]`;
    h('Facts', b.facts.map((f) => `- ${f.label}: ${flat(f.value)}${f.note ? ` (${flat(f.note)})` : ''}${ids(f)}`));
    h('What it does differently', b.differences.map((x) => `- ${flat(x.text)}${ids(x)}`));
    h('Based on', b.based_on.map((x) => { const m = byKey.get(x.machine); return `- ${m ? `[${m.full_name}](${site}/${m.key}/index.md)` : `[${x.name}](${x.url})`}${x.what ? `: ${flat(x.what)}` : ''}${x.licence ? `, ${x.licence}` : ''}${ids(x)}`; }));
    h('Files', b.files.map((f) => { const u = fileUrl(f); return `- [${f.name}](${u.startsWith('http') ? u : abs(f.download)}): ${flat(f.description)} (licence: ${f.licence}; ${f.status === 'archived' ? 'copy kept here' : 'link to the original'})`; }));
    h('Links', b.links.map((l) => `- [${l.title}](${l.url})`));
    h('Sources', b.sources.map((s) => `- [${s.id}] ${s.url ? `[${flat(s.title)}](${s.url})` : flat(s.title)}`));
    return o.join('\n');
  },
};

export const GROUPS = { 'multi-material': 'Multi-material', probes: 'Bed probes', displays: 'Screens', 'remote-control': 'Print servers and Wi-Fi boxes', 'filament-sensors': 'Filament sensors', 'filament-care': 'Drying and storing filament', 'filament-making': 'Making filament', toolheads: 'Toolheads', 'print-surfaces': 'Print surfaces', finishing: 'Washing and finishing', motion: 'Motion upgrades', cooling: 'Fans and air', lights: 'Lights', cameras: 'Cameras', power: 'Power', electronics: 'Adapters and sensors', stands: 'Stands and enclosures', automation: 'Automatic plate changing', other: 'Other' };
export const SOFTWARE = { by: { maker: 'by the maker', community: 'by the community' }, state: { works: 'works', old: 'no longer kept up', gone: 'gone' } };

export const BOARDGROUPS = { 'toolhead-boards': 'Toolhead boards', 'add-ons': 'Add-on boards and adapters', computers: 'Computers that run a printer', hats: 'Boards that plug onto them', screens: 'Screens', 'board-software': 'Software for these boards', 'smoothie-designs': 'Smoothieboard extension designs, not known to be built' };
// Hobby electronics: what a thing is, in the order the pages show it.
export const HOBBYGROUPS = { controllers: 'Microcontroller boards', 'small-boards': 'Small and wearable boards', shields: 'Shields', breakouts: 'Breakout boards and sensors', displays: 'Displays and lights', kits: 'Kits to solder', programmers: 'Programmers and serial adapters', tools: 'Tools', computers: 'Small computers', other: 'Other' };
export const CAME = { kit: 'A kit to solder', assembled: 'Ready made', both: 'A kit to solder, or ready made' };
// A part's page: parts/<kind>/<maker>/<id>/, or electronics/<maker>/<id>/ for hobby electronics.
export const partPath = (key) => (key.startsWith('electronics/') ? key : `parts/${key}`);

export function partsMd(title, list, { site, byKey, hobby = false }) {
  const grouped = list.some((p) => p.group);
  const o = [`# ${title}${hobby ? '' : ' for desktop 3D printers'}, ${grouped ? 'by group, ' : ''}oldest first`, '', `Data (JSON): ${site}/api/v1/${hobby ? 'electronics' : 'parts'}.json`, ''];
  const names = hobby ? HOBBYGROUPS : { ...GROUPS, ...BOARDGROUPS };
  const order = Object.keys(names);
  let group;
  for (const p of grouped ? [...list].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group)) : list) {
    if (p.group && p.group !== group) o.push(`# ${names[(group = p.group)]}`, '');
    o.push(`## ${p.name}${p.year ? ` (${p.year})` : ''}`, '', `${p.maker}. ${flat(p.summary)}`, '', `Page: ${site}/${partPath(p.key)}/index.md`, '');
    for (const f of p.facts || []) o.push(`- ${f.label}: ${flat(f.value)}`);
    if (p.based_on?.length) o.push(`- Based on: ${p.based_on.map((b) => b.name || b.part).join(', ')}`);
    const used = (p.used_in || []).map((u) => { const m = byKey.get(u.machine); return m ? `[${m.full_name}](${site}/${m.key}/index.md)` : u.name || u.machine; }).filter(Boolean);
    if (used.length) o.push(`- Used in: ${used.join(', ')}`);
    for (const f of p.files || []) o.push(`- File: [${f.title}](${f.url})${mark(f)}`);
    o.push('');
  }
  return o.join('\n');
}

export function partMd(p, { site, byKey }) {
  const o = [`# ${p.name}`, '', `> ${flat(p.summary)}`, '', `Page: ${site}/${partPath(p.key)}/`, `Data (JSON): ${site}/api/v1/${p.kind === 'electronics' ? 'electronics' : 'parts'}.json (key "${p.key}")`, ''];
  const h = (t, lines) => { if (lines.length) o.push(`## ${t}`, '', ...lines, ''); };
  const part = (x) => (x.part ? `[${x.name}](${site}/${partPath(x.part)}/index.md)` : x.name);
  h('Facts', [
    `- Maker: ${p.maker}${p.designer ? `, designed by ${p.designer}` : ''}`,
    ...(p.aliases.length ? [`- Also called: ${p.aliases.join(', ')}`] : []),
    ...(p.released || p.known_by ? [`- ${p.known_by ? 'Known by' : 'Released'}: ${p.released || p.known_by}${p.released_note ? ` (${flat(p.released_note)})` : ''}`] : []),
    ...(p.based_on.length ? [`- Grew out of: ${p.based_on.map((b) => `${part(b)}${b.note ? ` (${flat(b.note)})` : ''}`).join(', ')}`] : []),
    ...(p.led_to.length ? [`- Led to: ${p.led_to.map(part).join(', ')}`] : []),
    ...p.facts.map((f) => `- ${f.label}: ${flat(f.value)}`),
    ...(p.used_in.length ? [`- Used in: ${p.used_in.map((u) => { const m = byKey.get(u.machine); return m ? `[${m.full_name}](${site}/${m.key}/index.md)` : u.name; }).join(', ')}`] : []),
    ...(p.came_as ? [`- Came as: ${CAME[p.came_as]}`] : []),
    ...(p.revisions || []).map((r) => `- Revision ${r.name}${r.date ? ` (${r.date})` : ''}${r.note ? `: ${flat(r.note)}` : ''}`),
    ...(p.open || p.licence ? [`- Design: ${[p.open, p.licence].filter(Boolean).join(', ')}`] : []),
    ...(p.note ? ['', flat(p.note)] : []),
  ]);
  for (const d of p.designs) {
    h(`Design files: ${d.title}${d.rev ? ` (${d.rev})` : ''}`, [
      `- Licence: ${d.licence}, ${d.credit}. [Where they came from](${d.source_url})`,
      `- ${flat(d.route)}${d.native ? '' : " Compare with the maker's file before you order boards from it."}`,
      ...(d.colour_known ? [] : ["- The board's colour is not known."]),
      ...(d.model ? [`- [3D model (GLB)](${d.model})`] : [`- No 3D view yet${d.placeholders ? `: ${d.placeholders} parts have no model` : ''}.`]),
      ...d.files.map((f) => `- [${f.label}](${f.url})${mark(f)}`),
      ...(d.versions ? [
        `- Versions sold: ${d.versions.length}. The 3D model shows ${d.versions[0].name} at first.`,
        ...d.versions.map((v) => `  - [${v.name}](${site}/${partPath(p.key)}/#version=${v.id}): ${flat(v.about)}`),
        `- Versions, from: ${d.version_sources.map((s) => `[${flat(s.title)}](${s.url})`).join(', ')}`,
      ] : []),
    ]);
  }
  h('Software', p.software.map((s) => `- [${s.name}](${s.url}): ${SOFTWARE.by[s.by]}, ${SOFTWARE.state[s.state]}${s.note ? `. ${flat(s.note)}` : ''}`));
  h('Files elsewhere', p.files.map((f) => `- [${f.title}](${f.url})${mark(f)}${f.note ? `: ${flat(f.note)}` : ''}`));
  h('Sources', p.sources.map((s) => `- ${s.url ? `[${flat(s.title)}](${s.url})` : flat(s.title)}`));
  return o.join('\n');
}

export function printersMd(machines, { site }) {
  return [`# All ${machines.length} printers, oldest first`, '', ...machines.map((m) => `- [${m.full_name}](${site}/${m.key}/index.md)${m.year ? ` (${m.year})` : ''}${m.aliases?.length ? `, also ${m.aliases.join(', ')}` : ''}`), ''].join('\n');
}

export function llms({ site, repo, brands, machines, hobby = [], kinds, agentRepo, builds = [] }) {
  return `# Printer Museum Archives

> Facts, sources, manuals, firmware and CAD for ${machines.length} desktop 3D printers from ${brands.length} makers, as they were sold. Free to use, no account and no key.

Use this to answer questions about a 3D printer (what it is, its specs, board, firmware, parts and files), or to help someone report a mistake, ask for a missing printer, or add one.

## Find a printer

1. Look for its name in [printers.md](${site}/printers.md), or in [search.json](${site}/api/v1/search.json).
2. Read its page as Markdown: \`${site}/<brand>/<printer>/index.md\`, for example ${site}/${machines.find((m) => m.key === 'printrbot/simple-pro')?.key || machines[0].key}/index.md. The same data as JSON: \`${site}/api/v1/machines/<brand>/<printer>.json\`.
3. If you are not sure which version someone owns, ask about the label, the year, the board or the bed size. Many printers were sold in several versions.

## How to answer

- Pages describe the machine **as it was sold**. The one in front of the person may have been changed, so ask, and check the board before you talk about wiring or firmware.
- "not known", "no source yet" and "sources disagree" mean exactly that. Say so. Don't fill the gap with a guess.
- Give the page address with your answer, and the source when it matters.
- Read the Safety section first and pass it on. Before anyone flashes firmware: match the exact board and version, and save the current settings and firmware if the board allows it. Mains wiring, heaters and thermal protection are where printers burn.
- The archive never says that a printer is safe to leave running. Give the known hazards and say that nobody has checked theirs.
- If the archive doesn't have the answer, say that. Anything you add from elsewhere, mark as not from the archive.

## Report, request, contribute

All of it goes to one place: ${repo}/issues. Make a link to the right form with the answers filled in, and let the person read and send it. **Never open an issue or a pull request without their yes:** both are public and carry their name. Leave out email addresses, serial numbers and home addresses. Look for an existing issue first.

- [Something is wrong or missing](${form(repo, '1-fix-fact.yml')}), also for something the person measured on their own stock machine: fields \`page\`, \`field\`, \`current\`, \`value\`, \`source\`
- [Request a printer](${form(repo, '2-request-machine.yml')}): fields \`brand\`, \`model\`, \`links\`, \`notes\`
- [Add a printer](${form(repo, '3-new-machine.yml')}): fields \`brand\`, \`model\`, \`released\`, \`build_volume\`, \`specs\`, \`sources\`, \`files\`
- [Add files or a manual](${form(repo, '4-add-files.yml')}): fields \`machine\`, \`files\`, \`licence\`, \`origin\`
- [Add CAD](${form(repo, '5-add-cad.yml')}): fields \`machine\`, \`files\`, \`covers\`, \`licence\`, \`source\`, \`basis\`, \`checks\`. The maker's own CAD is official. Anyone else's is welcome too and is checked against a real machine before it is published.
- [Something else](${form(repo, '9-other.yml')}): fields \`page\`, \`details\`

Fill a field by adding \`&<field>=<text>\` to the link, URL-encoded, e.g. \`${form(repo, '2-request-machine.yml', { brand: 'Acme', model: 'One' })}\`. Drop-down answers are chosen by the person.

A pull request is even better: read [AGENTS.md](${repo}/blob/main/AGENTS.md) and [CONTRIBUTING.md](${repo}/blob/main/CONTRIBUTING.md). A rough one is a fine start; the maintainers can finish it.

Before drawing CAD or making a simulation of a printer, claim it: with the person's yes, comment with its name on https://github.com/printermuseum/simulations/issues/1. Free printers and instructions: https://github.com/printermuseum/simulations.

## Data

- [API guide](${repo}/blob/main/docs/API.md): facts, confidence and pictures explained
- [index.json](${site}/api/v1/index.json): every printer and brand, with the field names
- [compare.json](${site}/api/v1/compare.json): the specs of all printers side by side
- [files.json](${site}/api/v1/files.json): every file, with licence and address, and copies of whole shop websites
- [guides.json](${site}/api/v1/guides.json): how-to guides, such as changing the firmware of a printer, in Markdown
- [slicers.json](${site}/api/v1/slicers.json): slicers and printing programs, with dates and what each grew out of
- [software.json](${site}/api/v1/software.json): firmware and software projects, each with a copy that is updated daily
- [Skill and MCP server](${agentRepo}): the same help as an installable tool

${builds.length ? `## Community builds

Printers that somebody designed and built, never a product or a widely built design. They are not counted above. Data: [community.json](${site}/api/v1/community.json).

${builds.map((b) => `- [${b.name}](${site}/community/${b.id}/index.md): ${b.designer}, ${b.year}`).join('\n')}

` : ''}## Mods

- [Mods](${site}/mods/index.md): changes people made, for many printers and for one

## Parts

Each board, stepper driver, hotend, extruder and accessory also has its own page: \`${site}/parts/<kind>/<maker>/<part>/index.md\`. Boards with published design files list them there.

${kinds.map(([k, t, n]) => `- [${t}](${site}/parts/${k}/index.md): ${n}, oldest first`).join('\n')}
${hobby.length ? `
## Hobby electronics

A collection of its own: boards and kits that are not printer parts. Data: [electronics.json](${site}/api/v1/electronics.json). Each has a page at \`${site}/electronics/<maker>/<id>/index.md\`.

${hobby.map((m) => `- [${m.name}](${site}/electronics/${m.id}/index.md): ${m.count}, oldest first`).join('\n')}
` : ''}
## Brands

${brands.map((b) => `- [${b.name}](${site}/${b.id}/index.md)`).join('\n')}

## Optional

- [About](${site}/about/): what the archive keeps and why
- Licence: the data is CC BY-SA 4.0. Archived files keep their makers' licences.
`;
}
