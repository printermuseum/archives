# Vendored viewer files

Copied here so the site loads nothing from other hosts. Board pages load them only after a click.

| File | From | Version | Licence |
|---|---|---|---|
| `model-viewer.min.js` | npm `@google/model-viewer` | 4.4.0 | Apache-2.0 (`model-viewer-LICENSE.txt`) |
| `meshopt_decoder.js` | npm `meshoptimizer`, `meshopt_decoder.cjs` renamed | 1.3.0 | MIT (`meshoptimizer-LICENSE.txt`) |
| `kicanvas.js` | KiCanvas bundle from kicanvas.org, taken December 2026; SHA-256 before the patches `ca910f25276c3efb9aacb3a5d6341d4d9af4736d4c875fb0440d2cc856865ab7` | no version number | MIT (`kicanvas-LICENSE.md`) |
| `material-symbols-outlined.woff2` | npm `@material-symbols/font-400` | 0.51.0 | Apache-2.0 (`material-symbols-LICENSE.txt`) |

## Patches to `kicanvas.js`

1. Removed the stylesheet link to `fonts.googleapis.com` at the end of the file. `site.css` declares
   "Material Symbols Outlined" (the icons) from the local font; text falls back to system fonts.
2. A board now opens zoomed to its `Edge.Cuts` outline, not to the drawing sheet: in the viewer's `load()`,
   `this.zoom_to_page()` became `zoom_to_board()` when the document has an outline.
3. The icon template's `<use xlink:href="${r}">` became `"${new fr(r)}"` (written into the HTML before it is
   parsed): the browser asked the server for the placeholder `$$:0:$$` and got a 404.
4. The help panel's GitHub picture, which was not in the bundle, became the word "GitHub".

To update: copy the new file, make the changes again, and open a board page with the browser's network panel:
no request may go to another host.
