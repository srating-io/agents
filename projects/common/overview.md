# @srating-io/common

Shared **runtime** constants and helpers: organization ids, division ids, terminology ids, and the
current season per organization. No dependencies, no side effects, no app state.

Types live in a separate package, `@srating-io/types`.

- [`conventions.md`](conventions.md) — rules for changing this package

## Commands
- `npm run build` — `clean` then `tsc` → `dist/`
- No tests, no linter. Verify with `npx tsc --noEmit`.

## Layout
```
src/organization.ts   ORGANIZATION_ID, CURRENT_SEASON, class Organization
src/division.ts       DIVISION_ID, class Division
src/terminology.ts    TERMINOLOGY_ID
src/index.ts          barrel — HAND MAINTAINED, not generated
```

## Rules
- `src/index.ts` is hand written here. A new file is invisible until you add it.
- Everything is a `const ... as const` object or a class of `static` methods. Helpers take the id
  as an argument — nothing reads global state, the network or the DOM.
- Ids are database uuids and are identical in every environment. Copy them, never invent one.
- ESM only; relative imports keep the `.ts` extension.
- Only terminology rows that code actually branches on belong here.

## Release
`npm version <patch|minor|major>` then `git push --follow-tags`. The `v*` tag triggers the npm
publish workflow; `prepublishOnly` runs the build.
