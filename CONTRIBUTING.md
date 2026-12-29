# Contributing

The Printer Museum Archives record 3D printers **as they shipped**, with every fact sourced. It's data first: you edit YAML,
CI checks it, and the site is built from it.

## The flow

**No git needed:** [open an issue](https://github.com/printermuseum/archives/issues/new/choose) with the form that fits.
Just want a printer added? The name is enough. A bot replies with what is still missing. The request stays open until the
printer is fully covered and everyone in it agrees; anyone can add facts, photos, files or corrections there.

**With a pull request:**

1. Fork this repo, or press the pencil on a file, and change the data under `brands/`. An issue first is optional.
2. Send it, even when it's rough. Say what you are unsure of. Leave **Allow edits by maintainers** ticked: we finish it
   with you by adding to your branch, and you keep the credit.
3. CI checks the schema, sources, checksums, licences and sizes. A comment lists what to fix and what your pull request
   changes in the archive.
4. We merge it and the site rebuilds. Each page's history comes from git.

**With an AI assistant:** it should read [AGENTS.md](AGENTS.md) first. You are responsible for what it sends in your
name, so open the sources yourself.

## Files

```
community/<id>.yaml                          a community build (see Community builds below)
brands/<brand>/brand.yaml
brands/<brand>/<machine>/machine.yaml       stock data only
electronics/<maker>.yaml                    hobby electronics (see Hobby electronics below)
brands/<brand>/<machine>/files.yaml         archived files: sha256, size, licence, origin, where stored
brands/<brand>/<machine>/files/             small files (< 20 MB) stored in the repo
brands/<brand>/<machine>/thumbs/<id>.webp   small picture for a file in files.yaml (see File pictures below)
brands/<brand>/<machine>/mods/<id>.yaml     changes to the machine, kept apart from stock
brands/<brand>/<machine>/mod-links.yaml     mods we link to but have not written up yet (see Mods below)
brands/<brand>/<machine>/photos/photos.yaml + images (≤ 1.5 MB each, licence per photo; the first stock photo is the card picture)
brands/<brand>/photos/photos.yaml           optional brand picture (otherwise the brand card uses a machine's)
brands/<brand>/<machine>/model/<name>.sc    SolidCraft models of the stock machine, listed in machine.yaml
brands/<brand>/<machine>/simulation/        the machine moved by its own firmware in the browser (see Simulations below)
```

Start a machine with `npm run new-machine -- <brand> <id> "<Model name>"`. The worked example is
`brands/printrbot/simple-pro/`. Schemas are in `schema/`; `docs/research-brief.md` has the rules in one page.

## Mods

There are two ways to list a mod, and one mod is only ever in one of them:

- **A link** in `mod-links.yaml`: title, author, address, type, one line in your own words, and the day you opened the page
  (`checked`). Anyone can add one in a few minutes. Example: `brands/p3steel/p3steel/mod-links.yaml`.
- **Written up** in `mods/<id>.yaml`: what it needs, the steps, and how to go back to stock. When you write up a link, keep its
  `id` and take it out of `mod-links.yaml`.

A mod that fits many printers (a toolhead, a Klipper add-on, a slicer script) goes in `mods/general.yaml`, in the same format plus a
`group`; the groups are in `schema/mods-general.schema.json`. `machines` names printers only where the author does.

`based_on` says what a mod was made from, so people get credit for the work others built on. Give a name and one of `mod` (another
mod or link of this machine), `machine` (a printer in the archive) or `url`. Add it only where the author says so. Write a
`licence` only as the page states it. Your own mod counts: publish it anywhere public, then link it here.

A whole printer that somebody rebuilt from another one is a community build.

## Community builds

A community build is a printer that somebody designed and built, but that was never a product or a widely built design.
A printer that was sold, or a design that many people built, belongs in the timeline, under `brands/`.

To add your own, copy `community/micro-kossel.yaml` to `community/<id>.yaml` and change it (`schema/community.schema.json`):
name, designer (a name or handle you want shown), year, a one-line summary, facts with sources, what it is based on, links
and files. Your blog, repository or forum thread is a fine source. Files go in `community/<id>/files/` and need a licence;
without one we link to them. Pictures go in `community/<id>/photos/` and are listed under `photos:`, with the same fields
as `photos.yaml`, so say under which licence we may show them. No git? [Open an issue](https://github.com/printermuseum/archives/issues/new/choose)
with a link to your build.

## Rules

- **Stock first (Jeff's rule).** `machine.yaml` describes the machine as it left the factory. Factory options
  (kit/assembled, an extended bed the maker sold) are `variants`. Anything else is a mod.
- **Every fact has a confidence.** `measured` and `sourced` need source ids; `disputed` lists every value with
  its sources; `needs-source` marks help wanted. Never guess. A wrong fact is worse than a missing one.
- **Dead links:** add `archived_url` (web.archive.org) instead of deleting the source. Use the capture's full
  14-digit timestamp; a rough one (`/web/2016/…`) redirects to the nearest capture and the validator rejects it.
- **Only archive what may be shared:** open hardware and software, or files the maker offered publicly. Anything
  else is listed with `status: link-only`. Every file states its licence.
- **Big files** (≥ 20 MB) go to a GitHub Release asset with a copy on the Internet Archive, listed in
  `storage:` with their sha256. CI re-checks them weekly.
- **No personal data.** No emails, no addresses. Credits are a handle or name, only with the person's OK.

## Locally

```
npm ci
npm run validate     # the same checks CI runs
npm test
npm run export       # writes build/api/v1
```

## Licences

Data: CC BY-SA 4.0 (`LICENSE-DATA.md`). Code: MIT (`LICENSE`). Each archived file keeps its own licence.

## File pictures

Every file on the site has a picture or an icon. Drawings, CAD and documents show what is in them: a PDF its first page,
a DXF or STL a drawing of the part, a STEP file a render. Firmware, settings, code and archives get an icon by
themselves. To make the pictures (needs PyYAML, Pillow, PyMuPDF, ezdxf, matplotlib and numpy):

```
python3 tools/file-pictures.py --keep /some/folder <brand>/<machine>       PDF, DXF and STL files that have none yet
python3 tools/file-pictures.py --from render.png <brand>/<machine>/<id>    your own render, for STEP and other CAD
```

The name is the file's `id` in `files.yaml`. Leaving the picture out is fine; the file then shows an icon.

## Photos

Photos show the stock machine. Prefer free ones: CC0, public domain, CC BY or CC BY-SA (never NC or ND). Where no
free catalog shot exists, a maker's own catalog photo may be used (`add-photo.mjs --manufacturer`), or else a
magazine's or shop's (`--publisher NAME`). The site shows no credit or source for those, and `photos.yaml` keeps its origin for takedowns (see TAKEDOWN.md).
Cards only use catalog-style shots: the whole machine on a white, light or seamless background (`--plain`).
Anything else (a room, a bench, an event) still shows on the machine page. A good scene photo can become a card
picture with `python3 tools/cutout-photo.py brands/<brand>/<machine> <photo file>` (needs `pip install "rembg[cpu]"`):
it cuts the machine out onto white, keeps the licence and credit, and records the edit. Check the result by eye.

```
node tools/commons-photo.mjs brands/<brand>/<machine> "File:<Commons file>.jpg" [--plain] --caption "<Brand Model>" --alt "<what's visible>"
node tools/add-photo.mjs brands/<brand>/<machine> <url or file> [--plain] --caption "…" --licence "CC BY-SA 4.0" --credit "…" --origin-url <page>
```

A plain grey studio background becomes white with `python3 tools/whiten-photo.py IN OUT`.

Both resize the photo, record its licence, author and source, and add it to `photos.yaml`. `add-photo` also strips
metadata (EXIF and GPS) and needs ImageMagick. Every page that shows a photo lists its credit.

## Parts and accessories

`parts/<kind>/<maker>.yaml`, where kind is `boards`, `drivers` (plug-in and soldered stepper drivers), `hotends`, `extruders` or `accessories`
(`schema/parts.schema.json`). `based_on.part` is `maker/id` in the same kind, or `kind/maker/id` in another.
An accessory is something added beside a printer and needs a `group`: `multi-material`, `probes`, `displays`,
`remote-control`, `filament-sensors`, `filament-care`, `filament-making`, `toolheads`, `print-surfaces`, `finishing`,
`motion`, `cooling`, `lights`, `cameras`, `power`, `electronics`, `stands`, `automation` or `other`. A board that is not a printer's main board has one too: `toolhead-boards`, `add-ons`,
`computers`, `hats`, `screens`, `board-software` or `smoothie-designs`. Any part may list `software` (name, url, `by`: maker or community, `state`: works, old or gone,
note with the date you looked). A picture goes in `parts/<kind>/photos/<maker>-<id>.jpg` (or png, webp; 1.5 MB at
most), under the same rules as printer photos.

## Hobby electronics

The boards and kits people learned electronics with: `electronics/<maker>.yaml` (`schema/electronics.schema.json`). It is a
collection of its own. A board made for a 3D printer goes in `parts/boards/`. The worked example is the Digg Button in
`electronics/adafruit.yaml`.

- One entry per product. A new version of the same board is a line under `revisions`, oldest first. A board that got a new
  name (Arduino NG, then Diecimila) is an entry of its own, joined by `based_on`.
- `group` says what it is, one each: `controllers`, `small-boards`, `shields`, `breakouts`, `displays`, `kits`, `programmers`,
  `tools`, `computers` or `other`. `came_as` is `kit`, `assembled` or `both`.
- `released` only when a page you opened gives the date. Otherwise `known_by`, the earliest dated sign of it, and say in
  `released_note` what that sign is. A year alone is fine.
- Every fact has a source. Labels to use where they fit: Processor, Clock, Memory, Voltage, Pins, USB, Power, Size, Price.
- **Design files:** find the licence of each design first. "Open source" without a licence name is not a licence: leave
  `licence` out, link the files under `files`, and say so in `note`. Files that may be shared go through
  `electronics/designs.json`, which works like `parts/designs.json` below.
- **Photos:** `electronics/photos/<maker>-<id>.jpg` (or png, webp; 1.5 MB at most) with `photo: {licence, credit, url}` on the
  entry. Only CC0, public domain, CC BY or CC BY-SA, or your own photo under one of these. It must show this very product,
  not a later version or a copy of it.
- `based_on.part` is `maker/id` for another entry here, or `boards/arduino/mega` for one under `parts/`.
- Respect a site that refuses automatic visitors: use an archived copy or another source.

## Board design files

`parts/designs.json` lists the files of the repository `printermuseum/boards` that each board page shows (it is made
there, not by hand; `tools/lib/designs.mjs` says what it must hold). Give a design `"official": false` when somebody
other than the maker changed the board. No licence, no copy: link to the source from the part's `files` instead.
`model` and `picture` stay null while any part of the board is a placeholder box. The viewers are vendored in
`site/static/vendor/` (see its README).

A printer page can show a web viewer of its CAD: `model.viewers` in `machine.yaml` (title, url, size_mb, credit, note).

## CAD

The maker's own CAD is **official** and goes in untouched. Anyone else's is **unofficial**: welcome too, and published
after a check against a real stock machine. What to send and what we check: [docs/cad.md](docs/cad.md).

## SolidCraft models

Each `.sc` goes in the machine's `model/` folder and is listed in `machine.yaml`, best one first (it gives the page
its picture). CI makes the preview and a STEP export. Stock machine only: nothing from one person's own printer.

```yaml
model:
  status: done                 # in-progress while a better version is still being made
  versions:
    - id: complete
      kind: complete           # factory | constrained | complete | modelled (docs/API.md says what each means)
      name: Complete stock model
      file: model/play-complete.sc
      summary: The factory CAD with moving axes, every screw, belts and the two official bed upgrades.
      based_on: play-step      # the maker's CAD, an id in files.yaml
      variants: [heated-bed, play-hb]   # ids in this machine.yaml's variants
      assumed: [Belt length]   # anything not sourced or measured
      licence: CC-BY-SA-3.0    # share-alike CAD gives share-alike models; the validator checks
      credit: Printrbot (original CAD)
```

## Taking a printer: CAD or simulation

1. Pick one nobody is on: [the list](https://github.com/printermuseum/simulations/blob/main/PRINTERS.md).
2. Comment on [the issue](https://github.com/printermuseum/simulations/issues/1) that you are taking it. No form. You have a few days; say so if you need longer.
3. Open a draft pull request here with your first good file. CAD first, the simulation in a second one.
4. Stopping halfway? Comment what you have and where it is, and somebody goes on from there.

## Simulations

A printer may have a simulation beside its CAD: the machine in the browser, moved by its real firmware on a simulated board. The CAD comes in one pull request, the simulation in a second one. Open them as drafts early.

```
brands/BRAND/MODEL/model/                    SolidCraft source, listed in machine.yaml as above
brands/BRAND/MODEL/simulation/               model.glb.gz, motion.json, machine.json, cables.json
brands/BRAND/MODEL/simulation/prints/NAME/    sim.json, run.json.gz, print.gcode.gz
```

The tools, the scoring rules and the instructions for an AI agent are at https://github.com/printermuseum/simulations. You can point your own AI at them and say "make this one".

- The same rules as for models: stock machine only, only files that may be shared, a licence for what you add.
- "Allow edits by maintainers" must be on, from a fork under your own account. We go through the whole design, comment on every small thing, and fix it in your branch if you can't or don't want to.
- `made_with` in `simulation/machine.json` and in each print's `sim.json` says which AI models, at which effort, built and checked it, how many rounds it took and what a person did by hand. The pull request has the same, with a box you tick. It is your own word: nobody can verify it, and the checks on the model are what count.
- Recommended: Opus 5.6 or Astra 6.3 on high, with a second AI checking the work. Less is not refused; we look at it more closely. Work done by hand is welcome; say so.
