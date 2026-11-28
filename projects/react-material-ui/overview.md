# @esmalley/react-material-ui

A from-scratch React component library following the Material Design spec. **No MUI, no Radix, no
Tailwind, no CSS files** — styles are generated at runtime by `Style` from `@esmalley/ts-utils`,
and colours come from `useTheme()`.

Live docs and playground: [ux.srating.io](https://ux.srating.io).

- [`architecture.md`](architecture.md) — how the library is put together
- [`conventions.md`](conventions.md) — the component authoring pattern

## Commands
- `npm run build` — clean → generate barrel → declarations → esbuild ESM+CJS → CJS shim
- `npm run watch` — rebuild on change, for use with `npm link` into an app
- `npm test` / `npm run test:watch` — vitest + @testing-library/react, specs in `tests/`
- `npx tsc --noEmit`, `npx eslint .`

## Layout
`src/` is grouped by role — `baseline`, `buttons`, `calendar`, `container`, `contexts`, `display`,
`hooks`, `input` (+ `input/hooks`), `layout`, `loading`, `menu`, `modal`, `overlay`, `table`,
`text` — plus the generated `index.ts`.

## Rules
- **`src/index.ts` is generated** during `prebuild`. Add a file and it is exported; prefix it with
  `_` to keep it internal.
- **Import extensions matter**: `.tsx` for components, `.js` for `.ts` modules. The barrel
  generator follows the same rule.
- Most components need `'use client'` — they consume the theme context.
- **Never add a UI dependency.** `dependencies` is empty; `@esmalley/ts-utils`,
  `@esmalley/react-material-icons`, `react` and `react-dom` are peers.
- No CSS file exists in this package and none should be added.
- The library is domain-free: nothing about sports, seasons, routing or an API belongs here.
- **A new or changed prop is not done until `react-material-ui-docs` has it.** That repo is the
  published page at [ux.srating.io](https://ux.srating.io): update the component's demo and its
  `PropsTable` row as part of the same work, on its own branch there. Nothing catches a stale prop
  for you: `npm run coverage` there only checks that every **exported name** has a page, so a
  `PropsTable` that never mentions the new prop passes clean. The docs install the **published**
  package, so a new prop does not typecheck there until this one ships — write the docs change
  anyway and hand it off saying it is gated on the release.

## Release
`npm version <patch|minor|major>` then `git push --follow-tags`. A major bump in a peer needs the
`peerDependencies` range updated here too, or consumers hit an install-time conflict.
