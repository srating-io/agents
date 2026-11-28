# gui — gotchas

Read before changing history or URL handling, a server-rendered surface, layout helpers, or
styling, and before chasing a bug that only shows on back/forward or in a private league.

## Every server render is anonymous (2026-11)
Server components call the API with the deployment secret and no session.
- A private fantasy league comes back from `Surface/FantasyGroup.tsx` `getData()` cut to five
  columns (`fantasy_group_id, organization_id, division_id, season, private`); the entry in
  `Surface/FantasyEntry.tsx` to three. Membership is only checked in the client `load()`.
- So anything **derived on the server** silently answers "no" for a private league while the
  client says "yes". Decide it in the browser off the redux slice, guarded on
  `fantasy_group.fantasy_group_id === <route id>` since the slice is shared; pass the server's raw
  inputs down rather than a conclusion. `components/hooks/useSurvivorDateBar.ts` is the example.
- To reproduce without logging in, temporarily make the strip guard `if (fantasy_group) {` and
  load a public pool; the redacted `document.title` confirms it is active.

## History and the URL (next 16.3.8, 2026-11)
- `State.updateURL`'s raw `history.pushState` is safe: Next patches it to copy its internal state,
  so the following `router.push` of the same url becomes a replace. One view change is one history
  entry; do not remove either call.
- **A back or forward re-runs the server render**, giving a ReduxWrapper a new, anonymous prop
  object. A wrapper that blindly dispatches it overwrites the full row the client `load()` put in
  the slice, and nothing repairs it because `load` is memoized on an id that did not change. Treat
  the server render as a seed: write it only when the id differs.
- `reset(false)` does not re-read the url; follow it with `updateFromURL()` or `?view=` and
  `?subview=` are dropped. Scope a client `load()` to the route's id: browser back and the in-app
  `BackButton` bypass `components/helpers/Navigation.ts`.
- **Never write URL params from a mount or seed effect.** A raw `replaceState` of new params makes
  Next treat the next server refresh as a search-param navigation, which scrolls: on a live game
  the first `Refresher` refresh, about 15s in, jumps to the top. The page scrolls inside
  `.overlay_scroller`, so `scrollTop = 0` on `html` does nothing. Seed the slice instead. To catch a
  jump, wrap the `scrollTop` setter, `scrollIntoView` and `history.*State` with stack logging.

## Layout helpers (2026-11)
- `DateBar.tsx` exports `getMarginTop, getBreakPoint, getDateBarHeight` together, but
  **`getMarginTop()` is a hook** (it calls `useWindowDimensions()`). Called inside a JSX branch it
  throws `Rendered more hooks than during the previous render` and the page shows the error
  boundary while the server log stays 200. Assign it to a const in the component body.
- `useWindowDimensions` returns width 0 on the server, so server HTML is the phone layout.
- The Chrome `resize_window` tool does not change `window.innerWidth` here. To test a mobile
  branch, temporarily make `getBreakPoint()` return `9999` and measure with
  `getBoundingClientRect()`; the global `Header` has its own breakpoint.

## Styling and the build (2026-11)
- Every component class comes from `Style.getStyleClassName()` in `@esmalley/ts-utils`, which
  injects its CSS from the browser. A component rendered only on the server has a class name and
  no rule. Callers must be `'use client'`.
- Turbopack's persistent cache keeps an old module resolution across rebuilds, so the output can
  come back byte-identical; delete `.next` after changing what a package resolves to.
- A junctioned `@esmalley/*` package resolves its `@esmalley/ts-utils` peer from the **main**
  checkout's `node_modules`, a second module instance. Copy `package.json` and `dist` instead when
  testing an unpublished build.
- `next start` does not serve files added to `public/` after the build.
- `mysql decimal` values arrive as strings; coerce before rendering or they show `NaN`.
