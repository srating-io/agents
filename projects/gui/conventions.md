# srating.io-gui — conventions

## Adding a page
1. `Surface/<Name>.tsx` — extend `Surface` (or an existing Surface for a variant), export the
   decorate-args type, implement the metadata and the tree.
2. `app/<path>/page.tsx` — `await` the params, build the Surface, return its output. Add
   `generateMetadata` using the same Surface. Keep the route file free of anything else.
3. `components/generic/<Name>/` — the Server / Client / ClientWrapper trio.
4. Add the route to the navigation helper so it is reachable.
5. If it has state, add a slice — and its entry in `LayoutWrapper`.

Search params are forwarded into the Surface **only when present**, so the Surface's own defaults
apply otherwise. 404s come from the Surface, not the route.

## Adding a slice
Copy an existing one. Declare the url params, local-storage keys and push-state keys on the
controller, set the initial state, and export the standard five actions. Then:

- Register the reducer in the store.
- **Add its url-sync action to `LayoutWrapper`.** Forgetting this is the documented footgun —
  browser back/forward silently leaves stale state behind.
- If the slice reads local storage at module scope, wrap the parse defensively. One corrupt value
  throws while the store is being imported, and the whole app is a blank page.

Use the key-based actions rather than writing bespoke reducers; use the url-writing variant only
for state the address bar should reflect.

## Data fetching
- Server components fetch; client components receive props and use the client caller only for
  updates and interactions.
- Type every call with the shared endpoint types — the callers return `any`, so the annotation is
  the only check.
- Pick a cache window comparable to an existing call for similar data. Credentials are never cached.
- Every mutation goes through a purpose-built API function; generic writes are not available to
  this app.

## Components
- Reach for `@esmalley/react-material-ui` first. `components/generic/` is for domain-specific
  composition, not for re-inventing primitives.
- Export the skeleton from the same file as the client component so the `Suspense` fallback matches
  the real layout.
- Colors come from the theme, never literals. Icons are deep-imported one at a time.
- The library's `Modal` toggles visibility only — its children stay mounted, so they ship inside the
  server-rendered HTML even while it is closed. Gate the `<Modal>` element itself when its contents
  should not be public; gating only the button that opens it is not enough.

## What an anonymous visitor sees
There is no middleware and no route-level auth. `isValidSession` is component-level conditional
rendering, so routes, page metadata, nav and tab labels, and paywall copy all render for logged-out
visitors and for crawlers — only the values behind them are withheld. Treat any string that is not
inside an authenticated branch as published.

- A slice that reads local storage only when `window` exists falls back to its default during SSR,
  so **the slice default is what a crawler receives**, whatever the user later toggles.
- Icons count as copy. Check the rendered glyph rather than the label, and grep the whole repo — the
  same icon is imported separately by the sidebar, the footer nav and the homepage.

User-visible strings stay free of betting vocabulary: odds, money line, spread betting, over/under,
parlay, picks, sportsbook, Vegas. Google Ads disapproved the site under its Online Gambling policy
over precisely this copy, and the root layout carries the Ads conversion tag. Market data is
"market lines"; model output is "projections".

## Helpers
`components/helpers/` holds plain classes, no JSX: static classes for id/sport logic, and
row-wrapping classes constructed around an API row for formatting and derived values. Put display
logic there rather than inside a component.

Two things to know:
- The defaults module exists to break an import cycle — import ids from it inside other helpers,
  not from the organization helper.
- Helpers that read the store must not be called conditionally inside a component, or hook order
  changes between renders.

## Naming and file placement
| Thing | Where |
| --- | --- |
| a page's data + tree | `Surface/` |
| a reusable domain component | `components/generic/` |
| formatting or derived values over an API row | `components/helpers/` |
| an always-on effect | `components/handlers/` |
| a React hook | `components/hooks/` |
| a type describing an API row or endpoint | the shared types package, not `types/` |

The market-line page is routed at `/[sport]/projections`, but its Surface, its slice, its `?view=`
values, its local-storage keys and the pricing type behind it are all still called `picks`. The
mismatch is deliberate: those are internal identifiers, and renaming them would touch many files and
discard saved user preferences for no external gain. Only the url and the visible labels moved.

## Server actions
There is one, and it is a public endpoint — anything reachable through it must validate its input
against an allowlist. Do not widen it casually.
