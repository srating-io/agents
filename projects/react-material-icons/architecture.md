# react-material-icons — architecture

`src/` is disposable output. This is the chain that produces it.

```
build.sh
  upgrade @material-design-icons/svg → rm -rf src/
  for each variant (filled, outlined, round, sharp, two-tone):
      copy SVGs, resolving name collisions
      SVGR → components, renamed with the variant suffix
      append the names to src/utils/manifest.json
  write src/index.ts from every generated component

scripts/generate-loaders.mjs   manifest → src/utils/loaders.ts (dynamic import map)
tsc                            declarations
build.mjs                      esbuild, file-per-file, into dist/esm and dist/cjs
```

## Naming
SVG name → PascalCase → variant suffix. Filled has no suffix; the others are `Outlined`, `Round`,
`Sharp`, `TwoTone`. A name starting with a digit is prefixed with `Icon` — JavaScript cannot export
such an identifier. That prefix rule exists in **two** places (the filename in `build.sh`, the
component name in `template.cjs`) and both must agree.

When two upstream SVGs normalise to the same identifier, the second gets an `Alt` suffix. Which one
loses depends on glob order, so an upstream update can move the suffix between icons.

## Runtime
`src/utils/Icon.tsx` wraps each generated SVG: it maps `size` and `color` onto the element's style,
renders inline with `fill: currentColor`, forwards the ref, and spreads the caller's props last.
Every icon is memoised.

This file exists twice — on disk, and as a heredoc inside `build.sh` that rewrites it. Change both.

## Package shape
Three export paths: the barrel, `./utils/*`, and `./*` for deep icon imports. Output mirrors `src/`
file-for-file rather than bundling, which is what makes the deep imports resolve and keeps
tree-shaking viable.

Three artefacts are worth knowing about:
- `src/utils/manifest.json` — the authoritative list of component names, grouped by variant
- `src/utils/loaders.ts` — `{ IconName: () => import(...) }` for when the name is only known at runtime
- `src/index.ts` — the 10k-line barrel; correct but expensive to import
