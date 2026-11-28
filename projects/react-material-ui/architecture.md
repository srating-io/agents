# @esmalley/react-material-ui — architecture

## Three things everything depends on

**Theme.** A context holding just `'dark' | 'light'`; `useTheme()` builds the palette from it.
Every colour in every component comes from there — no literals.

**Style.** `Style.getStyleClassName()` from `@esmalley/ts-utils` hashes a style object, injects the
rule once and returns a class name. It supports nested selectors, which is why there is no CSS
file, no CSS-in-JS library and no utility framework. Layering comes from the shared z-index map in
the same module.

**Portals.** Overlays (menu, modal, anchored surface, drawer, toast) render into a `#menu-root`
node. Any app embedding the library must provide it, and a new overlay should reuse it rather than
inventing another target.

## Composition
Components are grouped by role, and the larger ones are built from the smaller ones — a date input
is a text input plus a calendar inside an anchored surface; a select is an input plus a menu. Prefer
composing an existing primitive over writing a parallel one.

Inputs are the one place with real shared machinery: a hook layer owns focus, touched state,
validation and label behaviour, and a form-level registry lets a save button collect errors from
inputs it does not own. Any new input builds on that rather than reimplementing it.

Tables come in two forms: thin semantic wrappers around real table elements, and a windowed table
driven by a column-definition object. The column definition is deliberately open-ended — apps
attach their own metadata to it, and the library never interprets those fields.

## Build
| Step | Does |
| --- | --- |
| `prebuild` | regenerates `src/index.ts` from `src/`, skipping `_`-prefixed files |
| `build:types` | declarations into `dist/types` |
| `build:js` | esbuild bundles the barrel into `dist/esm` and `dist/cjs` |
| `fix:cjs` | nested `package.json` marking the CJS output as CommonJS |

Everything in `package.json` is marked external, so React, the theme and the icons are never
bundled in. The output carries a `"use client"` banner, which is what lets a server-rendered app
consume it without extra transpile config.

Single entry point — there are no deep imports. Everything comes from the package root.

## Watch mode
`npm run watch` runs declarations and the bundler together and rebuilds on change. Pair it with
`npm link` from an app. Bundlers often do not follow the resulting symlink, so the app side may
need a tracing-root override in development.

## Verification
`npx tsc --noEmit` type-checks components transitively through the barrel — a `.tsx` nothing
imports is not checked.

`npm test` runs the vitest suite in `tests/` — component behaviour per group, the input hook
layer, and an SSR smoke test that renders the exports through `renderToString`. Coverage is
partial, so changes are still verified in the docs site playground as well.
