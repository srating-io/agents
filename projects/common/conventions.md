# @srating-io/common — conventions

## Adding a file
Create it under `src/`, then **add the export to `src/index.ts` by hand** — this package has no
barrel generator. Export values and types separately:
```ts
export { FOO_ID, Foo } from './foo.ts';
export type { FooID } from './foo.ts';
```

## Adding an organization or division
1. Add the uuid to `ORGANIZATION_ID` / `DIVISION_ID`, copied from the database.
2. Add the `CURRENT_SEASON` entry — the type is `Record<OrganizationID, number>`, so a missing one
   is a compile error.
3. Add the matching `get*()` / `is*()` methods, and fold it into the grouping helpers
   (`isBasketball`, `isFootball`, `getSportText`, `getEmoji`).

Consumers hardcode their own defaults per sport; a new organization is not live until they are
updated too.

## Season rollover
`CURRENT_SEASON` is the single source of truth. Changing it is a source change **plus a version
bump plus a publish plus a dependency bump in every consumer**. A consumer pinned to the old
version silently keeps using the previous season.

## Does it belong here?
| Yes | No |
| --- | --- |
| an id the code compares against | an interface describing an API row → `@srating-io/types` |
| a pure helper over those ids | anything reading app state, Redux, `window` or the network |
| the current season | display/formatting logic with UI opinions → the consuming app |
| | generic utilities (dates, colors, sorting) → `@esmalley/ts-utils` |
