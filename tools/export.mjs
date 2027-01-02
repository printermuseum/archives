#!/usr/bin/env node
// Exports the YAML data under brands/ as the archive's JSON API, version 1.
//
//   node tools/export.mjs [OUT]          default OUT = build/api/v1
//
// The API is the only thing a UI reads. Its shape is fixed by schema/api/v1/*.schema.json, and every export is
// validated against it, so the UI and the data can change independently. Breaking changes mean a new version
// directory (v2) published next to v1, never an edit of v1's shape.
//
// Environment (all optional):
//   ARCHIVES_SITE_URL   public base URL the API is served under, e.g. https://example.github.io/archives
//                         (absolute URLs such as the SolidCraft "open" link need it)
//   ARCHIVES_REPO_URL   e.g. https://github.com/printermuseum/archives (edit and issue links, and big downloads:
//                         tools/lib/offsite.mjs)
//   ARCHIVES_BRANCH     default main
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, loadAll, loadCommunity, loadGeneralMods, GENERAL_MODS_FILE, loadGuides, loadParts, partPhoto, partRef, readYaml, gitHistory, gitFolderHistory, rel } from './lib/data.mjs';
import { validate, makeAjv, countFacts, isOfficial } from './validate.mjs';
import { loadDesigns } from './lib/designs.mjs';
import { offsite, packed, rawBase, rawUrl } from './lib/offsite.mjs';
import zlib from 'node:zlib';
import { fileBadge, fromMaker, versionBadge, designBadge, OFFICIAL, COMMUNITY } from './lib/badges.mjs';

export const API_VERSION = 1;
const SOLIDCRAFT_APP = 'https://docs.solidcraft.io/app/';

const env = (k, d = '') => (process.env[k] || d).replace(/\/+$/, '');

export function buildApi({ brands = loadAll(), partFiles = loadParts(), siteUrl = env('ARCHIVES_SITE_URL'), repoUrl = env('ARCHIVES_REPO_URL'), branch = env('ARCHIVES_BRANCH', 'main'), history = true, designs = loadDesigns(), community = loadCommunity(), generalMods = loadGeneralMods() } = {}) {
  const allKeys = new Set(brands.flatMap((b) => b.machines.map((m) => `${b.id}/${m.id}`)));
  const fields = readYaml(path.join(ROOT, 'schema', 'fields.yaml'));
  const generated = new Date().toISOString();
  const apiBase = siteUrl ? `${siteUrl}/api/v${API_VERSION}` : '';
  // Paths in the API are relative to the API root (…/api/v1/). `assets/…` holds copies of repo-stored files.
  const assetPath = (absPath) => `assets/${rel(absPath).split(path.sep).join('/')}`;
  const absolute = (relPath) => (apiBase ? `${apiBase}/${relPath}` : null);
  const editUrl = (absPath) => (repoUrl ? `${repoUrl}/edit/${branch}/${rel(absPath)}` : null);
  const blobUrl = (absPath) => (repoUrl ? `${repoUrl}/blob/${branch}/${rel(absPath)}` : null);
  const hist = (p, folder) => (history ? (folder ? gitFolderHistory(p) : gitHistory(p)) : []).map((c) => ({ ...c, url: repoUrl ? `${repoUrl}/commit/${c.hash}` : null }));

  const assets = []; // [absPath, apiRelativePath]
  const addAsset = (abs) => {
    const p = assetPath(abs);
    assets.push([abs, p]);
    return p;
  };
  // Stored compressed: the site's download button unpacks it again.
  const addPacked = (abs) => {
    if (!packed(rel(abs).split(path.sep).join('/'), fs.statSync(abs).size)) return addAsset(abs);
    const p = `${assetPath(abs)}.gz`;
    assets.push([abs, p]);
    return p;
  };
  // A download: big ones are not copied, their address is the repository's (tools/lib/offsite.mjs).
  const filesUrl = rawBase(repoUrl, branch);
  const addDownload = (abs) => {
    const file = rel(abs).split(path.sep).join('/');
    return filesUrl && offsite(file, fs.statSync(abs).size) ? rawUrl(filesUrl, file) : addAsset(abs);
  };

  // A card picture: the photo and everything needed to credit it.
  // Manufacturer photos publish no credit or source (Ray, 2026-12-21); the repo keeps origin_url for takedowns.
  const cadPicture = (model, name, photos) => {
    const v = photos.some((p) => p.stock) ? null : [...(model.versions || [])].filter((x) => x.preview).sort((x, y) => (y.kind === 'factory') - (x.kind === 'factory'))[0];
    return v ? picture({ src: v.preview, alt: `${name}, CAD model`, caption: 'CAD model', licence: v.licence, credit: v.credit }) : null;
  };
  const picture = (ph) => (ph ? { src: ph.src, alt: ph.alt || ph.caption, caption: ph.caption, licence: ph.licence ?? null, licence_url: ph.licence_url ?? null, credit: ph.credit ?? null, origin_url: ph.origin_url ?? null } : null);
  const photoList = (photosDoc, dir) =>
    (photosDoc?.data.photos || []).map((ph) => {
      const out = { ...ph, src: addAsset(path.join(dir, 'photos', ph.file)), stock: ph.stock !== false, background: ph.background || 'scene' };
      if (ph.manufacturer || ph.publisher) for (const k of ['publisher', 'licence', 'licence_url', 'credit', 'origin_url', 'source', 'manufacturer']) delete out[k];
      return out;
    });

  // A listed file with its download address. `dir` holds what `storage` names; `thumbs` is the folder with thumbs/.
  const fileEntry = (f, dir, thumbs, extra, badge) => {
    const repo = (f.storage || []).find((s) => s.type === 'repo');
    const download = repo ? addDownload(path.join(dir, repo.path)) : null;
    const thumb = path.join(thumbs, 'thumbs', `${f.id}.webp`);
    return {
      ...f,
      ...extra,
      download,
      download_url: download ? (/^https:/.test(download) ? download : absolute(download)) : (f.storage || []).find((s) => s.type === 'release' || s.type === 'ia' || (s.type === 'git-mirror' && s.url?.includes('/raw/')))?.url || null,
      // A snapshot of what is in the file, made by tools/file-pictures.py.
      thumbnail: fs.existsSync(thumb) ? addAsset(thumb) : null,
      badge,
    };
  };

  const out = { files: new Map() };
  const put = (p, data) => out.files.set(p, data);

  const brandSummaries = [];
  const machineSummaries = [];
  const allFiles = [];
  const allMods = [];
  const allModLinks = [];
  const general = generalMods.map((x) => ({ ...x, machines: x.machines || [], edit_url: editUrl(GENERAL_MODS_FILE) }));

  for (const b of brands) {
    const bd = b.data;
    const machines = [];
    for (const m of b.machines) {
      const md = m.data;
      const key = `${b.id}/${m.id}`;
      const counts = countFacts(md);
      const files = (m.files?.data.files || []).map((f) => {
        const file = fileEntry(f, m.dir, m.dir, { machine: key }, fileBadge(f, bd));
        allFiles.push(file);
        return file;
      });
      const mods = m.mods.map((x) => {
        const mod = { ...x.data, machine: key, edit_url: editUrl(x.file) };
        allMods.push(mod);
        return mod;
      });
      const modLinks = (m.modLinks?.data || []).map((x) => ({ ...x, machine: key, edit_url: editUrl(m.modLinks.file) }));
      allModLinks.push(...modLinks);
      const photos = photoList(m.photos, m.dir);
      let model = md.model ? { ...md.model } : { status: 'wanted' };
      if (model.versions) {
        model.versions = model.versions.map(({ file, camera, ...v }) => {
          const abs = path.join(m.dir, file);
          const download = addDownload(abs);
          const url = /^https:/.test(download) ? download : absolute(download);
          const out = { ...v, official: isOfficial(v, files), checked: v.checked || null, download, size: fs.statSync(abs).size, open_url: url ? `${SOLIDCRAFT_APP}?open=${encodeURIComponent(url)}` : null, embed_url: url ? `${SOLIDCRAFT_APP}?embed&open=${encodeURIComponent(url)}` : null };
          // Rendered next to the .sc by tools/render-cad.mjs.
          const made = (ext) => abs.replace(/\.sc$/, `.${ext}`);
          if (fs.existsSync(made('png'))) out.preview = addAsset(made('png'));
          if (fs.existsSync(made('step'))) {
            out.exports = { step: addPacked(made('step')) };
            out.step_size = fs.statSync(made('step')).size;
          }
          // A light copy for the page's own 3D view: small, no joints. Made again whenever the .sc changes.
          if (fs.existsSync(made('glb'))) {
            out.light = addAsset(made('glb'));
            out.light_size = fs.statSync(made('glb')).size;
          }
          out.badge = versionBadge(out);
          return out;
        });
        // The first version is the main one; its links are also on the model itself.
        for (const k of ['download', 'open_url', 'embed_url', 'preview', 'exports']) if (model.versions[0][k] !== undefined) model[k] = model.versions[0][k];
      }
      const drawing = md.drawing ? addAsset(path.join(m.dir, md.drawing)) : null;
      const archived = files.filter((f) => f.status === 'archived').length;
      const health = {
        facts_total: counts.total,
        facts_sourced: counts.sourced,
        files_archived: archived,
        files_total: files.length,
        model: model.status,
        score: score(counts, archived, files.length, model.status),
      };
      const summary = {
        key,
        id: m.id,
        brand: b.id,
        brand_name: bd.name,
        name: md.name,
        full_name: `${bd.name} ${md.name}`,
        aliases: md.aliases || [],
        tagline: md.tagline || null,
        summary: md.summary,
        released: md.released || null,
        discontinued: md.discontinued || null,
        kinematics: md.kinematics,
        process: md.process || 'filament',
        build_volume: md.specs?.build_volume || null,
        flags: md.flags || {},
        model_status: model.status,
        drawing,
        // No clean photo: the CAD render stands in, and says so.
        picture: picture(photos.find((p) => p.stock && p.background === 'plain')) || cadPicture(model, `${b.data?.name || b.id} ${md.name}`, photos),
        thumbnail: photos.find((p) => p.stock && p.background === 'plain')?.src || model.preview || drawing,
        health,
        url: `machines/${key}.json`,
        added: history ? (gitFolderHistory(m.dir).at(-1)?.date ?? null) : null,
      };
      machineSummaries.push(summary);
      machines.push(summary);
      put(`machines/${key}.json`, {
        api_version: API_VERSION,
        generated,
        ...summary,
        aliases: md.aliases || [],
        variants: md.variants || [],
        price: md.price || null,
        predecessor: md.predecessor ? `${b.id}/${md.predecessor}` : null,
        successor: md.successor ? `${b.id}/${md.successor}` : null,
        successor_note: md.successor_note || null,
        built_on: md.built_on ? { machine: null, note: null, ...md.built_on, ...(md.built_on.machine && !allKeys.has(md.built_on.machine) ? { machine: null } : {}) } : null,
        sold_as: brands.flatMap((x) => x.machines.filter((y) => y.data?.built_on?.machine === key).map((y) => ({ relation: y.data.built_on.relation, name: `${x.data.name} ${y.data.name}`, machine: `${x.id}/${y.id}` }))),
        frame: md.frame || null,
        key_facts: md.key_facts || [],
        specs: md.specs || {},
        electronics: md.electronics || {},
        electronics_note: md.electronics_note || null,
        safety: md.safety || [],
        firmware: md.firmware || {},
        workflow: md.workflow || [],
        workflow_note: md.workflow_note || null,
        model,
        files,
        mods,
        mod_links: modLinks,
        general_mods: general.filter((x) => x.machines.includes(key)),
        photos,
        sources: md.sources || [],
        brand_info: { id: b.id, name: bd.name, accent: bd.accent, accent_dark: bd.accent_dark || bd.accent, status: bd.status, family: bd.family || [] },
        history: hist(m.dir, true),
        edit_url: editUrl(m.file),
        data_url: blobUrl(m.file),
      });
    }
    const years = machines.map((x) => yearOf(x.released)).filter(Boolean);
    // Family: every model, with its year filled from the machine page when the list has none.
    const family = (bd.family || []).map((f) => {
      const ms = f.machine ? machines.find((x) => x.id === f.machine) : null;
      const year = f.years ? Number(f.years.slice(0, 4)) : yearOf(ms?.released) ?? null;
      return { ...f, years: f.years || (year ? String(year) : null), year, series: f.series || null, machine: f.machine ? `${b.id}/${f.machine}` : null, picture: ms?.picture || null, thumbnail: ms?.thumbnail || null };
    });
    // Series in display order, the regular machine and its upgrades first, then larger ones; within each by year, then in the brand file's order.
    // A model without a year stays right after the one before it in the brand file, which is written in order.
    const at = new Map(); const last = {};
    for (const f of family) { at.set(f, f.year ?? last[f.series] ?? 0); last[f.series] = Math.max(at.get(f), last[f.series] ?? 0); }
    const inOrder = (a, z) => Boolean(a.larger) - Boolean(z.larger) || at.get(a) - at.get(z) || family.indexOf(a) - family.indexOf(z);
    const series = (bd.series || []).map((x) => ({ id: x.id, name: x.name, group: x.group || x.name, summary: x.summary || null, models: family.filter((f) => f.series === x.id).sort(inOrder) }));
    const brandPhotos = photoList(b.photos, b.dir);
    const coverMachine = bd.cover ? machines.find((x) => x.id === bd.cover) : family.map((f) => f.machine && machines.find((x) => x.key === f.machine)).find((x) => x?.picture);
    const bsum = {
      id: b.id,
      name: bd.name,
      summary: bd.summary,
      kind: bd.kind || 'company',
      status: bd.status,
      accent: bd.accent,
      accent_dark: bd.accent_dark || bd.accent,
      founded: bd.founded || null,
      closed: bd.closed || null,
      machine_count: machines.length,
      family_count: (bd.family || []).length,
      years: years.length ? [Math.min(...years), Math.max(...years)] : null,
      logo: bd.logo ? addAsset(path.join(b.dir, bd.logo)) : null,
      picture: picture(brandPhotos.find((p) => p.stock && p.background === 'plain')) || coverMachine?.picture || null,
      url: `brands/${b.id}.json`,
    };
    brandSummaries.push(bsum);
    put(`brands/${b.id}.json`, {
      api_version: API_VERSION,
      generated,
      ...bsum,
      aliases: bd.aliases || [],
      country: bd.country || null,
      city: bd.city || null,
      founders: bd.founders || null,
      successor: bd.successor || null,
      story: bd.story || '',
      links: bd.links || [],
      community_repos: bd.community_repos || [],
      family,
      series,
      photos: brandPhotos,
      machines,
      mirror: bd.mirror || null,
      maintainers: bd.maintainers || [],
      sources: bd.sources || [],
      history: hist(b.file, false),
      edit_url: editUrl(b.file),
    });
  }

  const counts = {
    brands: brandSummaries.length,
    machines: machineSummaries.length,
    files: allFiles.length,
    files_archived: allFiles.filter((f) => f.status === 'archived').length,
    mods: allMods.length,
    mod_links: allModLinks.length,
    general_mods: general.length,
    family_models: brandSummaries.reduce((n, b) => n + b.family_count, 0),
  };
  // Community builds: apart from brands and machines, so they are in no count, timeline or comparison.
  const builds = community.map(({ id, data: d, dir, file }) => ({
    id, name: d.name, designer: d.designer, year: d.year, summary: d.summary, text: d.text || '',
    facts: d.facts || [], differences: d.differences || [],
    based_on: (d.based_on || []).map((b) => ({ ...b, machine: allKeys.has(b.machine) ? b.machine : null })),
    files: (d.files || []).map((f) => fileEntry(f, dir, path.join(dir, id), {}, COMMUNITY)),
    links: d.links || [],
    photos: photoList(d.photos ? { data: { photos: d.photos } } : null, path.join(dir, id)),
    sources: d.sources,
    edit_url: editUrl(file),
  })).sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
  put('community.json', { api_version: API_VERSION, generated, builds });

  put('index.json', {
    api_version: API_VERSION,
    generated,
    site_url: siteUrl || null,
    repo_url: repoUrl || null,
    files_url: filesUrl,
    counts,
    fields,
    brands: brandSummaries,
    machines: machineSummaries,
    endpoints: {
      brand: 'brands/{brand}.json',
      machine: 'machines/{brand}/{machine}.json',
      files: 'files.json',
      mods: 'mods.json',
      timeline: 'timeline.json',
      compare: 'compare.json',
      software: 'software.json',
      guides: 'guides.json',
      slicers: 'slicers.json',
      parts: 'parts.json',
      coverage: 'coverage.json',
      community: 'community.json',
      search: 'search.json',
      schema: 'schema/',
    },
  });
  // Projects copied into the organisation: software/projects.yaml, kept by tools/forks/list.mjs.
  const software = readYaml(path.join(ROOT, 'software', 'projects.yaml'));
  put('guides.json', { api_version: API_VERSION, generated, guides: loadGuides() });
  put('slicers.json', { api_version: API_VERSION, generated, programs: readYaml(path.join(ROOT, 'software', 'slicers.yaml')).programs });
  put('software.json', { api_version: API_VERSION, generated, groups: software.groups, projects: software.projects });
  const names = new Map(machineSummaries.map((m) => [m.key, m.full_name]));
  const partKeys = new Set(partFiles.flatMap((f) => f.data.parts.map((p) => `${f.kind}/${f.maker}/${p.id}`)));
  const brandOf = new Map(brands.map((b) => [b.id, b.data]));
  const designsOf = (key) => (designs?.designs || []).filter((d) => d.parts.includes(key)).map((d) => designDoc(d, designs));
  const parts = partFiles.flatMap((f) => f.data.parts.map((p) => ({
    kind: f.kind, key: `${f.kind}/${f.maker}/${p.id}`, name: p.name, maker: f.data.maker, aliases: p.aliases || [], designer: p.designer || null, summary: p.summary,
    released: p.released || null, known_by: p.released ? null : p.known_by || null, released_note: p.released_note || null, ended: p.ended || null, year: Number((p.released || p.known_by || '').slice(0, 4)) || null,
    based_on: (p.based_on || []).map((b) => ({ name: b.name, part: b.part && partKeys.has(partRef(f.kind, b.part)) ? partRef(f.kind, b.part) : null, note: b.note || null })),
    led_to: partFiles.flatMap((x) => x.data.parts.filter((y) => (y.based_on || []).some((b) => b.part && partRef(x.kind, b.part) === `${f.kind}/${f.maker}/${p.id}`)).map((y) => ({ name: y.name, part: `${x.kind}/${x.maker}/${y.id}`, note: null }))),
    facts: (p.facts || []).map(({ label, value }) => ({ label, value })), open: p.open || null, licence: p.licence || null, files: (p.files || []).map(({ picture, ...x }) => ({ ...x, thumbnail: picture ? addAsset(path.join(ROOT, 'parts', f.kind, 'thumbs', picture)) : null, badge: fromMaker(x.url, brandOf.get(f.maker)) ? OFFICIAL : null })),
    designs: designsOf(`${f.kind}/${f.maker}/${p.id}`),
    group: p.group || null, software: p.software || [],
    picture: partPhoto(f.kind, f.maker, p.id) ? addAsset(partPhoto(f.kind, f.maker, p.id)) : null,
    text: p.text || null, pictures: (p.pictures || []).map((x) => ({ src: addAsset(path.join(ROOT, 'parts', f.kind, 'photos', x.file)), caption: x.caption, credit: x.credit || null, licence: x.licence || null, licence_url: x.licence_url || null, origin_url: x.origin_url || null })),
    used_in: (p.used_in || []).map((m) => (names.has(m) ? { name: names.get(m), machine: m } : { name: m, machine: null })),
    note: p.note || null, edit_url: editUrl(f.file),
    sources: [...new Set(p.sources)].map((id) => f.data.sources.find((s) => s.id === id)).filter(Boolean).map((s) => ({ title: s.title, ...(s.url ? { url: s.url } : {}) })),
  }))).sort((a, b) => (a.released || a.known_by || '9999').localeCompare(b.released || b.known_by || '9999') || a.name.localeCompare(b.name));
  put('parts.json', { api_version: API_VERSION, generated, parts });
  // Dated posts and videos: what people were writing and filming, and when.
  const coverDir = path.join(ROOT, 'coverage');
  const covers = (fs.existsSync(coverDir) ? fs.readdirSync(coverDir) : []).filter((f) => f.endsWith('.yaml')).sort()
    .map((f) => ({ id: f.replace(/\.yaml$/, ''), data: readYaml(path.join(coverDir, f)) }));
  put('coverage.json', {
    api_version: API_VERSION, generated,
    authors: covers.map(({ id, data }) => ({ id, name: data.author, about: data.about || null, home: data.home, checked: data.checked || null, missing: data.missing || null, count: data.items.length })),
    items: covers.flatMap(({ id, data }) => data.items.map((i) => ({ date: String(i.date), title: i.title, url: i.url, kind: i.kind, author: id, companion: i.companion || null, machines: (i.machines || []).filter((m) => names.has(m)), others: (i.machines || []).filter((m) => !names.has(m)), topics: i.topics || [] })))
      .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title)),
  });
  put('files.json', { api_version: API_VERSION, generated, collections: readYaml(path.join(ROOT, 'mirrors', 'collections.yaml')).collections, files: allFiles });
  put('mods.json', { api_version: API_VERSION, generated, mods: allMods, links: allModLinks, general });
  put('timeline.json', {
    api_version: API_VERSION,
    generated,
    events: [
      ...brandSummaries.flatMap((b) => [
        b.founded && yearOf(b.founded) ? { year: yearOf(b.founded), date: String(b.founded.value), type: 'brand-founded', brand: b.id, label: `${b.name} founded`, confidence: b.founded.confidence } : null,
        b.closed && yearOf(b.closed) ? { year: yearOf(b.closed), date: String(b.closed.value), type: 'brand-closed', brand: b.id, label: `${b.name} closed`, confidence: b.closed.confidence } : null,
      ]),
      ...machineSummaries.map((m) => (yearOf(m.released) ? { year: yearOf(m.released), date: String(m.released.value), type: 'machine-released', brand: m.brand, machine: m.key, label: m.full_name, confidence: m.released.confidence } : null)),
    ]
      .filter(Boolean)
      .sort((a, b) => a.year - b.year || a.date.localeCompare(b.date)),
  });
  // Compare: every comparable field of every machine, flattened, so a UI can build tables without loading
  // each machine document.
  const cmpKeys = Object.fromEntries(['specs', 'electronics', 'identity'].map((g) => [g, Object.entries(fields[g]).filter(([, v]) => v.compare).map(([k]) => k)]));
  put('compare.json', {
    api_version: API_VERSION,
    generated,
    fields: cmpKeys,
    machines: brands.flatMap((b) =>
      b.machines.map((m) => {
        const md = m.data;
        const identity = {
          released: md.released || null,
          discontinued: md.discontinued || null,
          price: md.price || null,
          // Plain values, not facts: the machine schema keeps them unsourced.
          kinematics: { value: md.kinematics, display: fields.kinematics[md.kinematics] },
          frame: md.frame ? { value: md.frame, display: md.frame } : null,
        };
        const pick = (group, keys) => Object.fromEntries(keys.map((k) => [k, group?.[k] || null]));
        return {
          key: `${b.id}/${m.id}`,
          full_name: `${b.data.name} ${md.name}`,
          specs: pick(md.specs, cmpKeys.specs),
          electronics: pick(md.electronics, cmpKeys.electronics),
          identity: pick(identity, cmpKeys.identity),
        };
      }),
    ),
  });
  put('search.json', {
    api_version: API_VERSION,
    generated,
    entries: [
      ...brandSummaries.map((b) => ({ type: 'brand', key: b.id, title: b.name, text: [b.summary, ...(brands.find((x) => x.id === b.id).data.aliases || [])].join(' '), url: b.url })),
      ...machineSummaries.map((m) => {
        const md = brands.find((x) => x.id === m.brand).machines.find((x) => x.id === m.id).data;
        return { type: 'machine', key: m.key, title: m.full_name, text: [m.summary, ...(md.aliases || []), md.electronics?.mainboard?.value].filter(Boolean).join(' '), url: m.url };
      }),
      ...allFiles.map((f) => ({ type: 'file', key: `${f.machine}#${f.id}`, title: f.name, text: `${f.description} ${f.kind} ${f.licence}`, url: `machines/${f.machine}.json` })),
      ...builds.map((c) => ({ type: 'community', key: c.id, title: c.name, text: `${c.summary} Designed by ${c.designer}.`, url: 'community.json' })),
      ...general.map((x) => ({ type: 'mod', key: `general#${x.id}`, title: x.title, text: `${x.summary} ${x.author}`, url: 'mods.json' })),
      ...[...allMods, ...allModLinks].map((x) => ({ type: 'mod', key: `${x.machine}#${x.id}`, title: x.title, text: `${x.summary} ${x.author}`, url: `machines/${x.machine}.json` })),
    ],
  });
  return { files: out.files, assets };
}

// One design of a board, with every path made into a full address.
function designDoc(d, { base, repo }) {
  const url = (p) => (p ? base + p.split('/').map(encodeURIComponent).join('/') : null);
  const sizes = new Map(d.files.map((f) => [f.path, f.size ?? null]));
  const at = (p) => (p ? { url: url(p), name: p.split('/').at(-1), size: sizes.get(p) ?? null } : null);
  return {
    id: d.id, title: d.title, rev: d.rev || '', licence: d.licence, credit: d.credit, source_url: d.source_url, format: d.format, route: d.route, native: d.native,
    colour: d.colour || null, colour_known: Boolean(d.colour_known), components: d.components ?? null, placeholders: d.placeholders,
    picture: d.placeholders === 0 ? url(d.picture) : null, model: d.placeholders === 0 ? url(d.model) : null, model_size: d.placeholders === 0 ? d.model_size ?? null : null,
    board: at(d.board), schematics: (d.schematics || []).map(at), repo,
    files: d.files.map((f) => ({ path: f.path, url: url(f.path), kind: f.kind, label: f.label, size: f.size ?? null, badge: designBadge(f, d) })),
    ...(d.versions ? {
      versions: d.versions.map((v) => ({ id: v.id, name: v.name, about: v.about, picture: d.placeholders === 0 ? url(v.picture) : null })),
      version_sources: d.version_sources.map(({ title, url }) => ({ title, url })),
    } : {}),
  };
}

function yearOf(fact) {
  if (!fact || fact.value === undefined || fact.value === null) return null;
  const m = String(fact.value).match(/^(\d{4})/);
  return m ? Number(m[1]) : null;
}

// 0-100: facts sourced (60), files archived (20), CAD model (20).
function score(counts, archived, totalFiles, modelStatus) {
  const f = counts.total ? counts.sourced / counts.total : 0;
  const a = totalFiles ? archived / totalFiles : 0;
  const c = { done: 1, 'in-progress': 0.5 }[modelStatus] || 0;
  return Math.round(60 * f + 20 * a + 20 * c);
}

/** Validates an export against the API schemas. Returns a list of error strings. */
export function checkApi(files) {
  const ajv = makeAjv();
  const dir = path.join(ROOT, 'schema', 'api', `v${API_VERSION}`);
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.schema.json'))) ajv.addSchema(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const id = (n) => `https://printermuseum.xyz/schema/api/v${API_VERSION}/${n}.schema.json`;
  const errors = [];
  for (const [p, data] of files) {
    const which = p === 'index.json' ? 'index' : p.startsWith('brands/') ? 'brand' : p.startsWith('machines/') ? 'machine' : p.replace(/\.json$/, '');
    const v = ajv.getSchema(id(which));
    if (!v) {
      errors.push(`${p}: no API schema "${which}"`);
      continue;
    }
    if (!v(data)) for (const e of v.errors) errors.push(`${p}: ${e.instancePath || '/'} ${e.message}`);
  }
  return errors;
}

function writeOut(outDir, { files, assets }) {
  // Models are big, so a repeat export keeps the copies that have not changed and removes only what is gone.
  const wanted = new Set([...assets].map(([, p]) => path.join(outDir, p)));
  if (fs.existsSync(outDir)) for (const e of fs.readdirSync(outDir, { recursive: true, withFileTypes: true })) {
    const f = path.join(e.parentPath, e.name);
    if (!e.isDirectory() && !wanted.has(f)) fs.rmSync(f);
  }
  for (const [p, data] of files) {
    const dest = path.join(outDir, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, JSON.stringify(data, null, 2) + '\n');
  }
  for (const [abs, p] of assets) {
    const dest = path.join(outDir, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const pack = p.endsWith('.gz') && !abs.endsWith('.gz');
    const from = fs.statSync(abs), have = fs.statSync(dest, { throwIfNoEntry: false });
    if (have && (pack || have.size === from.size) && Math.abs(have.mtimeMs - from.mtimeMs) < 2) continue;
    if (pack) fs.writeFileSync(dest, zlib.gzipSync(fs.readFileSync(abs), { level: 9 }));
    else fs.copyFileSync(abs, dest);
    fs.utimesSync(dest, from.atime, from.mtime);
  }
  // Publish the schemas with the API so consumers can validate what they read.
  const sdir = path.join(outDir, 'schema');
  fs.mkdirSync(sdir, { recursive: true });
  for (const d of [path.join(ROOT, 'schema'), path.join(ROOT, 'schema', 'api', `v${API_VERSION}`)]) {
    for (const f of fs.readdirSync(d).filter((n) => n.endsWith('.json'))) fs.copyFileSync(path.join(d, f), path.join(sdir, f));
  }
  const digest = crypto.createHash('sha256');
  for (const [p, data] of [...files].sort(([a], [b]) => a.localeCompare(b))) digest.update(p).update(JSON.stringify({ ...data, generated: undefined, history: undefined }));
  return digest.digest('hex').slice(0, 12);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const outDir = path.resolve(process.argv[2] || path.join(ROOT, 'build', 'api', `v${API_VERSION}`));
  const { errors } = validate();
  if (errors.length) {
    for (const e of errors) console.error(`error    ${e.file}: ${e.msg}`);
    console.error(`\nData has ${errors.length} error(s); run node tools/validate.mjs. Nothing exported.`);
    process.exit(1);
  }
  const api = buildApi();
  const apiErrors = checkApi(api.files);
  if (apiErrors.length) {
    for (const e of apiErrors) console.error(`api      ${e}`);
    console.error(`\nThe export breaks the v${API_VERSION} API contract (schema/api/v${API_VERSION}/). Nothing written.`);
    process.exit(1);
  }
  const tag = writeOut(outDir, api);
  console.log(`Exported ${api.files.size} documents and ${api.assets.length} assets to ${path.relative(process.cwd(), outDir) || '.'} (content ${tag}).`);
}
