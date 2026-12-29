# Hinário Publisher

Turns an hinário in the [`.lvr` format](https://github.com/livrodafloresta/lvr) into a
print-ready PDF. It runs entirely in the browser: the file never leaves the computer.

- A6 booklet, four pages on each A4 sheet, or an A4 booklet
- pages in the order for cutting and stacking, or in sequence
- double-sided with a wider margin on the binding side, by the printer or in two passes
- optional cut marks, adjustable font size
- interface in English, Portuguese and Spanish

It is the print tool of [livrodafloresta.com](https://livrodafloresta.com). How to print,
cut and bind is in the [user guide](docs/PRINT_TOOL_USER_GUIDE.md).

**Browsers:** use Chrome or Edge on a computer. Safari 18 and newer mostly works, but may add
blank pages. Firefox and phones are not supported.

## Development

Needs Node 22.18 or newer.

```bash
npm install
npm run dev      # opens /app.html; "Load example" uses public/example.lvr
npm test         # reading a file, order of the pages on the sheets
npm run lint
npm run build    # static files in dist/
```

`dist/` works from any folder of a web server. For a fixed base path, set
`VITE_BASE_PATH=/path/` when building.

The tests do not cover the page layout. After changing it, build an hinário with long hinos
as A6 and A4, single- and double-sided, and compare the PDF with the preview.

## How it works

1. `src/parseHinario.ts` reads the file with
   [`@livrodafloresta/lvr`](https://github.com/livrodafloresta/lvr), which also computes the
   repetition bars.
2. `src/components/PrintLayout.tsx` renders the whole hinário as one long HTML document.
3. `src/paged-export-worker.ts`, in a hidden iframe (`paged-export.html`), cuts it into
   pages. It measures: an hino is split between stanzas, and inside a stanza only if the
   stanza is taller than a page.
4. `src/imposition.ts` decides which page goes where on the A4 sheets;
   `ImpositionLayout.tsx` (A6) or `OneUpPreview.tsx` (A4) shows them.
5. The browser prints that preview. `public/print*.css` hides everything else.

Worth knowing:

- **Never hide the iframe with `display: none`.** Without a layout there is nothing to
  measure.
- **A4 pages are 296.8 mm high**, 0.2 mm less than A4: Safari adds blank pages otherwise.
- **The margins exist twice**, in `public/print*.css` and in the constants at the top of
  `src/paged-export-worker.ts`. Change both.
- **Bars are not redrawn after a page break.** A bar that runs over a page break continues
  only beside the lines it belongs to.
- The class names `pagedjs_…` come from Paged.js, which an earlier version used.
- `preview.html` is a read-only A4 preview without the print options.

## Embedding

`app.html?embedded=workspace` is the tool inside another page, such as the web editor on
[livrodafloresta.com](https://livrodafloresta.com). Upload step, intro text and footer are
hidden; the parent hands the file in.

All messages are same-origin only: the app sends with `targetOrigin =
location.origin` and ignores anything whose `event.origin` differs or whose
`event.source` is not `window.parent`.

| Direction | Message | When |
|---|---|---|
| app → parent | `{ type: "ready" }` | once the listener is attached (twice in `npm run dev`: React StrictMode mounts twice) |
| parent → app | `{ type: "lvr-load", text, settings?, id? }` | `text` is the `.lvr` file content; `settings` is a partial `HinarioSettings` merged onto the current ones. Resets the preview like a new upload |
| app → parent | `{ type: "settings-change", settings, loadId }` | on mount and after every settings change, always the full `HinarioSettings` - also when the change came from `lvr-load`, so don't answer it with another `lvr-load`. `loadId` is the `id` of the last `lvr-load` the app applied (`null` before any) |

The mount-time `settings-change` (the defaults) is already on its way when the parent
answers `ready`, so it arrives after the parent's `lvr-load`. `loadId` is how the parent
tells it apart: only a `settings-change` carrying its own load's `id` belongs to that
hinário.

The parent should post `lvr-load` only after `ready`. A parse error shows in the
app as usual; nothing is reported back. Dev test parent:
`npm run dev`, then open `/src/workspace-test.html` (not a build input, never deployed).

## Contributing

**Please do not post lyrics or hinário files** in issues, pull requests or tests, unless you
hold the rights. Rebuild the case with invented lines, as in `public/example.lvr`.

## License

[MIT](LICENSE). Fonts and icons have [their own licences](THIRD-PARTY-NOTICES.md).
