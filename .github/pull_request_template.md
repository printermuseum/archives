<!-- A rough start is welcome. Leave "Allow edits by maintainers" ticked and we finish it with you.
     If there is an issue for this, write: Closes #123 -->

**What this adds or changes**

-

**Checks**

- [ ] Stock data only. Changes to a machine go in `mods/`, not in `machine.yaml`.
- [ ] Every new fact has a `confidence` and, unless it is `needs-source`, a source with a URL.
- [ ] Every file added under `files/` is listed in `files.yaml` with its licence and origin.
- [ ] No personal data (no emails, no addresses; credits only with the person's OK).
- [ ] CAD says `cad_origin: official` only if the maker drew it. Unofficial CAD: how the sizes were found is written above.
- [ ] `npm run validate` and `npm test` pass locally.

**Not sure about**

- <!-- anything we should look at; say so too if an AI helped -->

The **Data** check posts a table of what this changes in the archive.

<!-- The rest is only for a 3D model or a simulation. Delete it for any other change. -->

## How this was made (required for a new or changed model or print)

This is your own word. Nobody can verify it; the checks on the model are what count. Say it as it was, also when it is below the requirement.

| | |
|---|---|
| Builder AI: exact model name and version | |
| Builder effort level | |
| Checking AI: exact model name and version (a separate session from the builder) | |
| Checking AI effort level | |
| Number of build and check rounds | |
| What a person did by hand | |
| SolidCraft version | |

The same facts are in `made_with` in `simulation/machine.json` and each print's `sim.json`.

- [ ] I attest that this is the model and effort that really did the work.
- [ ] "Allow edits by maintainers" is on. Expect us to go through the whole design and comment on small things. Fix them yourself, or say so and we do it in your branch.

## Rubric result

The checker's verdict and score per stage (`make/RUBRIC.md`):

## Check outputs

<details><summary>check.py --model, npm run validate, health, overlap-check, plain-parts, build_model.py, simulator summary</summary>

```
```

</details>

## Assumed, missing, unchecked
