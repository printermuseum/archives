# Archive data API (v1)

The archive is **data first**. The YAML under `brands/` is the source of truth; `tools/export.mjs` turns it into
a static JSON API, and every UI (the site in `site/`, or anyone else's) reads only that API. Changing or replacing
a UI never touches the data, and reshaping the data never breaks a UI without a new API version.

```
brands/**/*.yaml ──validate──▶ tools/export.mjs ──contract check──▶ /api/v1/*.json ──▶ site/ (or any client)
   (source of truth)                                (schema/api/v1)       (GitHub Pages)
```

## Where it lives

- Published: `<site>/api/v1/` on GitHub Pages (CORS open, so any origin can fetch it).
- Built locally: `npm run export` writes `build/api/v1/`.
- Every pull request gets the export as a CI artifact, plus a comment listing what changed in the data.

## Documents

| Path | What |
|---|---|
| `index.json` | Start here: counts, every brand and machine summary, field labels (`fields`), endpoints. |
| `brands/{brand}.json` | A brand: facts, story, links, `family` (every model, with `machine` keys for those with pages), `series` (the same models grouped into product lines, larger models last), `picture`, photos, machines, mirror, history. |
| `machines/{brand}/{machine}.json` | A machine as it shipped: specs, electronics, firmware, workflow, model (CAD), files, mods, photos, `picture`, sources, history, edit links. |
| `files.json` | Every archived file, flat, with licence, checksum and download URL. `collections` lists copies of whole websites. |
| `mods.json` | Every mod, flat, and under `links` every mod we only link to (`mod-links.yaml`); `general` holds the ones that fit many printers. |
| `timeline.json` | Brand founded/closed and machine release events, sorted, each with its confidence. |
| `compare.json` | Every comparable field of every machine, for compare tables without N requests. |
| `guides.json` | How-to guides: title, summary, the printers each is for, and the text in Markdown. |
| `slicers.json` | Slicers and printing programs: dates, what each grew out of, milestones, our copy. |
| `software.json` | Firmware, software and open hardware projects copied into the printermuseum organisation, by group. |
| `coverage.json` | Dated posts and videos about 3D printers by eight authors, oldest first, each linked to the printers it covers. |
| `parts.json` | Boards, stepper drivers (`kind: drivers`), hotends, extruders and accessories. Accessories have a `group`; any part may have `software` (`{name, url, by, state, note}`) and a `picture`. `designs` lists a board's design files with full addresses (picture, 3D model, KiCad board, schematics, files), from `parts/designs.json`. `model` and `picture` are null while a part still has no 3D model. A board sold in several versions has `versions` (`{id, name, about, picture}`, the first is shown at first; `id` names a material variant in the model) and `version_sources`. Each part also has a page at `parts/{kind}/{maker}/{id}/`, with `index.md`. |
| `community.json` | Community builds: printers somebody designed and built that were never a product or a widely built design. Each has `id`, `name`, `designer`, `year`, `summary`, `facts`, `differences`, `based_on` (with `machine` keys for our pages), `files` (as on a machine), `links`, `photos` and `sources`. They are in no machine list, timeline, comparison or count. Pages: `community/{id}/`, with `index.md`. |
| `search.json` | A compact index (brands, machines, files, mods, community builds) for client-side search. |
| `../../llms.txt`, `../../printers.md` | For AI assistants: how to use the archive, and a list of all printers. Every printer, brand and parts page also has a Markdown version at `index.md`. |
| `schema/` | The data schemas and the API contract schemas. |
| `assets/brands/...` | Copies of repo-stored files (firmware, manuals, drawings, CAD, photos). Big downloads are not copied, see below. |

All paths inside documents (`url`, `download`, `drawing`, `thumbnail`, `model.preview`) are **relative to the API
root**. Absolute URLs (`download_url`, `model.open_url`, `model.embed_url`, `edit_url`, `history[].url`) are filled
when the export knows the site and repo URLs (it does on Pages).

## Where the files are

The site has a size limit, so a big download or SolidCraft model (`.sc`) is
not copied under `assets/`. Its `download` and
`download_url` are the full address of the same file in the repository, under `index.json` → `files_url`
(`https://raw.githubusercontent.com/...`, CORS open). So `download` is either relative to the API root or a full
`https://` address: resolve it as a URL, don't glue it onto the API root. Which files move is set in
`tools/lib/offsite.mjs` (size and kinds). A model's `open_url` and `embed_url` open it from the same address.
Pictures, PDFs and the Printrbot Play models stay on the site.

A big STEP export (`model.exports.step`) is stored compressed, so its address ends in `.step.gz`: unpack it with any
gzip tool. `step_size` is the size unpacked. The site's download buttons unpack it for the visitor.

GitHub serves text files such as `.stp` and `.dxf` as plain text. A program gets the file as it is; the site's pages
save it for the visitor. An old `api/v1/assets/...` address of a moved or compressed file is sent on by the site's "page not found"
page, in a browser with scripts. A build without a repo address (`ARCHIVES_REPO_URL`) copies everything.

## Pictures

Brand and machine summaries carry `picture`: `{src, alt, caption, licence, licence_url, credit, origin_url}` or
null. A machine's picture is its first stock photo with `background: plain` (a catalog-style shot or a cut-out; photos have `background` plain|scene and, when edited, `edit`). A brand's is its own photo, else its `cover` machine's, else the
first machine in family order that has one. Family and series entries carry the model's `picture` and `thumbnail`
(the page's catalog photo, else its model render, else its drawing). A picture that carries a licence must be shown with its credit.

## Series

`series[]` = `{id, name, group, summary, models[]}`, in the brand's chosen order. `group` joins related series under
one heading (Creality: Ender → Ender 2, Ender 3, Ender 5). `models` are family entries: the regular machine and its
upgrades by `year` (unknown last), then the ones marked `larger`. Ties keep the brand file's order.

## Facts

Every fact has the same shape everywhere:

```json
{ "value": { "x": 200, "y": 150, "z": 200 }, "display": "200 × 150 × 200 mm usable", "unit": "mm",
  "confidence": "measured", "sources": ["stock-simple-pro", "g2core-dump"], "note": "…" }
```

- `confidence`: `measured` (read from a stock machine), `sourced`, `disputed`, `needs-source`. Labels and help text
  are in `index.json` → `fields.confidence`.
- A `disputed` fact has `values: [{value, display, sources}]` with every competing value.
- `sources` are ids into the same document's `sources` list (`{id, title, url, archived_url, kind, date}`).
- Show `display` when present; otherwise format `value` (+ `unit`).
- Field labels and order: `index.json` → `fields.specs` / `fields.electronics` / `fields.identity`. A UI should
  iterate those, not hard-code field names.

## SolidCraft models

`model.status` is `wanted`, `in-progress` or `done`. When done: `model.download` (the `.sc`), `model.preview`
(PNG rendered in CI), `model.exports.step`, `model.open_url` (opens the SolidCraft app with full history)
and `model.embed_url` (viewer for an iframe: lazy-load it, it boots a wasm app).

A machine can have several models. `model.versions[]` lists them, best first, each with `id`, `kind`, `name`,
`summary`, `licence`, `opens_in` (how long it takes to open in SolidCraft, when measured), `light` (a small GLB for a web page, with
`light_size` in bytes, only where the machine has no `viewers`), its own `download`, `open_url`, `embed_url`, `preview` and `exports`, and optionally `credit`,
`based_on` (an id in `files`), `variants` (ids in `variants` that the file holds as configurations) and `assumed`
(what was not sourced or measured). `kind` is `factory` (the maker's CAD, untouched), `constrained` (the same, with
joints so the axes move), `complete` (also fasteners, belts, wiring and official variants) or `modelled` (drawn from
measurements). `official` is true when the model was made from the maker's own CAD; otherwise `checked` says who compared
it with a real machine, or is null. CAD entries in `files` carry `cad_origin` and `cad_check` the same way (`docs/cad.md`).
The links directly on `model` are those of the first version.

## Badges

Files, model versions and part links carry `badge`: `{kind, label}` or null. `official` ("Official source"): the maker's
own file (`cad_origin: official`, or an address on the maker's site or GitHub organisation, from the brand's `official`
and `repo` links). `ours` ("Built by us …"): our .sc, STEP and conversions. `community`: somebody else's. Show the label.

`model.viewers[]` (`{title, url, size_mb, credit, note}`) are web viewers to put in an iframe after a click.
`model.guides[]` (`{steps, url}`, and `version` where a page has several) are our build guides in 3D.

## Versioning rules

- `api_version` is in every document. v1's shape is fixed by `schema/api/v1/*.schema.json`; the export refuses
  to write output that breaks it, and CI runs that check on every PR.
- **Additive changes** (a new optional field, a new document) may land in v1.
- **Breaking changes** (renaming, removing or retyping a field) need `schema/api/v2/`, published alongside v1
  until UIs have moved.
- `generated` and `history` change on every build; diff tools ignore them.
