# Printer Museum Archives

Desktop 3D printers as they were made: specs with their sources, manuals, firmware and CAD, kept so the machines can
be run, repaired and rebuilt.

**Browse it: https://printermuseum.xyz/**

| Where | What |
|---|---|
| [`brands/`](brands) | The data, one folder per printer, in YAML. This is the source of everything else. |
| [`software/`](software) | The list of firmware, software and open hardware projects copied into this organisation, updated daily. |
| [`site/`](site) | The website. It reads only the JSON API, so it can be redesigned without touching the data. |
| [`docs/API.md`](docs/API.md) | The JSON API, free for anyone to use. |

The files themselves live in their own repos: [LulzBot](https://github.com/printermuseum/lulzbot),
[Printrbot](https://github.com/printermuseum/printrbot). Archive copies of shop websites:
[E3D](https://github.com/printermuseum/e3d-site), [Bondtech](https://github.com/printermuseum/bondtech-site),
[713 Maker](https://github.com/printermuseum/713-maker-site).

## Add or correct something

[Open an issue](https://github.com/printermuseum/archives/issues/new/choose) to report a mistake, request a printer or
send files. No coding needed. To edit the data yourself, read [CONTRIBUTING.md](CONTRIBUTING.md): a rough pull request is
a good start. CAD is welcome, [official or not](docs/cad.md).

## Build a printer in 3D

[Pick a printer nobody is on](https://github.com/printermuseum/simulations/blob/main/PRINTERS.md) and point your AI at the
[simulations kit](https://github.com/printermuseum/simulations): the machine in CAD, then moved by its real firmware in the
browser. A half-done model with honest notes is useful too.

**Claim it first:** [comment here with the printer's name](https://github.com/printermuseum/simulations/issues/1). That is all, no form.

## Ask an AI about a printer

Paste this into an assistant that can open web pages:

```
Read https://printermuseum.xyz/llms.txt and help me with my <printer>.
```

There is also a [skill and MCP server](https://github.com/printermuseum/agent). Agents that work on this repo read
[AGENTS.md](AGENTS.md).

```
npm ci && npm run validate && npm test && npm run serve   # http://127.0.0.1:18790/archives/
```

Data: [CC BY-SA 4.0](LICENSE-DATA.md). Code: [MIT](LICENSE). Archived files keep their makers' licences.
To have something removed, see [TAKEDOWN.md](TAKEDOWN.md).
