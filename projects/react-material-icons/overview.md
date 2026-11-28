# @esmalley/react-material-icons

React wrappers for every Material Design icon, in 5 variants. **`src/` is entirely generated** —
~10,600 components plus the barrel, produced from `@material-design-icons/svg` by `build.sh`.

- [`architecture.md`](architecture.md) — the generation pipeline and package shape
- [`conventions.md`](conventions.md) — what to edit, and how consumers import

## Commands
- `npm run build` — full regeneration: `scripts/build-icons.mjs`, then declarations, esbuild, and `scripts/fix-cjs.mjs`
- `npx tsc --noEmit` (checks `src/`)

`scripts/build-icons.mjs` is a fast, cross-platform Node.js script. `build.sh` is maintained as a wrapper.

## Layout
```
scripts/build-icons.mjs   GENERATES src/ — the source of truth for every icon
template.cjs              the SVGR component template (naming + wrapper)
svgr.config.cjs           SVGR options (ref, memo, svgo)
scripts/fix-cjs.mjs       generates lazy CommonJS barrel in dist/cjs/index.js
build.mjs                 esbuild, file-per-file mirror of src/ into dist/esm and dist/cjs
src/                      GENERATED — components, barrel, manifest, loaders
src/utils/Icon.tsx        hand-written runtime code (memoized wrapper with ref forwarding)
```

## Rules
- **Never edit a generated icon.** Build scripts delete `src/` wholesale. To change how icons render,
  edit `template.cjs`, `svgr.config.cjs`, or `src/utils/Icon.tsx` (and `ICON_TSX_CONTENT` in `scripts/build-icons.mjs`).
- To check whether an icon exists, read `src/utils/manifest.json`. Never `ls` or `grep` the
  10k-file directory.
- The package is per-file output with `sideEffects: false` so consumers can deep-import one icon.
  Do not introduce a top-level side effect or bundle the tree into one file.
- `react` is a peer dependency.

## Release
`npm version <patch|minor|major>` then `git push --follow-tags`.
