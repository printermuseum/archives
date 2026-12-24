# CAD: official and unofficial

Both are welcome. They are kept apart, and each page says which is which.

| | Who drew it | When we publish it |
|---|---|---|
| **Official** | The maker, or the project itself for an open design | As soon as its origin and licence are clear. The file stays untouched. |
| **Unofficial** | Anyone else: from measurements, a scan, or the maker's separate parts | After someone has compared it with the real machine |

In `files.yaml` every CAD file has `cad_origin: official` or `unofficial`. A SolidCraft model in `machine.yaml` counts
as official when its `based_on` is an official file.

## Sending CAD

Use the [Add CAD form](https://github.com/printermuseum/archives/issues/new?template=5-add-cad.yml), or a pull request.

- STEP or the native CAD file. STL alone is hard to check and hard to repair from.
- The stock machine. Upgrades belong with a mod.
- The licence, and whose files you started from. CAD made from share-alike files stays share-alike. Do not send files
  that were leaked, or bought under terms that forbid sharing.
- For your own work: how each size was found, and which parts are guesses. A guess is fine when it is marked.
- No maker logos added to parts that don't have them, and nothing personal in the file's properties.

## The check for unofficial CAD

The person who checks should not be the person who drew it, unless nobody else has the machine. The pull request shows
the model's overall size and largest parts, measured by a tool. Compare them with a stock machine, the maker's
drawings or the manual:

1. **Overall size** against the footprint, with the axes in the same position.
2. **At least five sizes** spread over the machine: frame, bed, rod or rail spacing, motor to pulley, nozzle to bed.
   Within 0.5 mm for cut and printed parts; exact for bought parts (rods, bearings, motors, extrusions).
3. **Travel** of each axis against the build volume.
4. **Parts** against the parts list: nothing big missing, nothing that isn't stock.
5. **Fit:** no parts running through each other where they are bolted together.

Write down the result. For a file, in `files.yaml`:

```yaml
    kind: cad
    cad_origin: unofficial
    cad_check:
      by: Name or handle of who checked
      date: "2026-12-24"
      against: [a stock machine, the maker's assembly manual]
      note: Seven sizes within 0.3 mm. The cable clip was not checked.
```

For a SolidCraft model, the same block is called `checked` and sits in its `model.versions` entry. Anything that was
not checked goes in `assumed`.

Until then: `status: pending` for a file, `model.status: in-progress` for a model. The validator refuses unofficial CAD
marked `archived` or `done` without its check, and pages show "Unofficial, not checked yet".

```
node tools/cad-report.mjs path/to/model.step    # sizes of a file (needs solidcraft-cli)
```
