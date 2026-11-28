# srating.io-gui — architecture

## Layers

```
app/          routing only — await params, build a Surface, return its output
Surface/      pages without Next.js — resolves the sport, fetches, returns the JSX tree
components/   generic/ (UI), handlers/ (always-on effects), helpers/ (domain logic), hooks/
redux/        one slice per page/feature, all on the shared State helper
```

**`app/`** stays thin on purpose: read the route params, construct the Surface, hand it the
arguments. Metadata comes from the same Surface.

**`Surface/`** is the real page layer. The base class turns a sport segment into an
organization / division / season (404ing when it cannot), and each subclass adds its metadata, its
data fetches with per-call cache windows, and the tree it renders. A Surface can extend another
Surface to make a variant of an existing page.

**`components/generic/<Feature>/`** splits into a `Header/` and a `Contents/<Tab>/` tree, each level
using the same trio:

| File | Kind | Role |
| --- | --- | --- |
| `Server.tsx` | async server component | fetches, merges, renders `Client` and any `Suspense` boundaries |
| `Client.tsx` | `'use client'` | the interactive UI; also exports the skeleton used as the fallback |
| `ClientWrapper.tsx` | `'use client'` | a client boundary around server children |

Streaming is explicit: the fast part renders immediately, the slow part sits behind `Suspense` with
a skeleton that matches the real layout.

## Data
One endpoint, one request shape: a POST of `{class, function, arguments}`.

- **Server side** — reads the unrestricted key from the environment. Never resolves to `undefined`
  (callers destructure it directly), so a failure returns an empty object and the page renders empty
  rather than crashing. It sends no session, so **every server render is anonymous**: columns gated
  on subscription come back null even when the visitor is a paying subscriber, and the real values
  arrive only with the client re-fetch. A value that fills in just after first paint is expected,
  not a bug. It also means the server-rendered HTML is exactly what an unauthenticated crawler sees.
- **Client side** — reads session / secret / kryptos fresh on every call from storage, falling back
  to Redux, and sends them as headers. It understands a small set of error codes: an expired secret
  triggers one retry after a refresh, and a stale-deploy code raises the "new version" prompt.

Cache windows are a property of the request, honoured by the API, not by Next.

## Shell
- **Root layout** fetches the per-instance credentials and mounts the always-on handlers (session,
  secret/kryptos refresh, dictionary, favourites, mutations, update prompt) plus the portal target
  for the UI library's overlays.
- **`app/template.tsx`** is the client shell: theme, baseline, header, footer, toasts, scroll
  container, and the websocket connection. Inbound socket messages may only write an allowlisted
  set of user-slice keys — the session, credentials and view are deliberately excluded.
- **`StoreProvider`** creates the store once and exposes it through a module-level accessor, which
  is how non-React code reads and dispatches.
- **`LayoutWrapper`** re-applies url state on browser back/forward by dispatching every slice's
  url-sync action.

## State
Every slice is generated from the same `State` controller: it declares which keys are url params,
which persist to local storage, and which push a history entry, and exposes the same five actions.
The controller no-ops when the current path does not match the slice, which is what lets the
back/forward handler dispatch all of them blindly.

## Styling
Resets in `styles/global.css` plus the UI library's baseline. Components use inline styles built
from the theme, or the shared style helper for pseudo-selectors. SSR of generated CSS is not solved
— styles are injected on the client.
