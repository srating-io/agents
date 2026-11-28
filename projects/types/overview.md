# @srating-io/types

Shared **type-only** package: every database row shape, and the `Arguments` / `Results` pair for
each custom API endpoint. Declarations only — `dist/index.js` is `export {};`.

Runtime constants (ids, current season) live in `@srating-io/common`.

- [`conventions.md`](conventions.md) — naming rules and what belongs here

## Commands
- `npm run build` — `clean` → `prebuild` (regenerates the barrel) → `tsc`
- No tests, no linter. Verify with `npx tsc --noEmit`.

## Layout
```
src/general.ts      sport-agnostic rows (team, game, player, coach, conference, elo, odds, …)
src/basketball.ts   basketball_* rows, extending the general base of the same name
src/football.ts     football_* rows, same pattern
src/auth.ts         user, session, secret, api key, notification
src/fantasy.ts      fantasy_* rows
src/payments.ts     subscription, pricing, payment router, payment token
src/api/<class>.ts  one file per API class → its endpoints' Arguments/Results
src/index.ts        barrel — AUTO-GENERATED, do not edit
```

## Rules
- Everything is exported as a **namespace**: `import type { General, Basketball, Game } from '@srating-io/types'`.
- `src/index.ts` is generated during `prebuild`. Add a file and the namespace appears
  (`coach_statistic_ranking.ts` → `CoachStatisticRanking`). Files starting with `_` are skipped.
- These describe the **wire format**, not raw column types — the API drops, nulls or scrambles
  columns based on access, so a NOT NULL column can legitimately be nullable here.
- Consumers list this under `devDependencies`; it is erased at build time.
- ESM, `.ts` import extensions, Apache-2.0 header on every file.

## Release
`npm version <patch|minor|major>` then `git push --follow-tags`.
