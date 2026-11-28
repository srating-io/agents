# A gui component on screen

With no API server, `next dev` serves every data page as a **404**: `getTeam`, `getRanking` and the
rest hit `ECONNREFUSED`, and the Surface renders "This page does not exist". It looks like a
routing bug. Check `dev.log` for `TypeError: fetch failed` before chasing anything else.

Render the component directly from a throwaway client page at `app/<name>/page.tsx`.
`app/layout.tsx` wraps every page in `StoreProvider` and `LayoutWrapper`, so redux, the theme and
the router all work without the Surface. Pass empty data (`games={{} as never}`) and the props the
component needs.

**Loading flags default to true.** Most contents components early-return a `LinearProgress` on a
loading flag, and some start true: `teamReducer.schedulePredictionsLoading` does, so
`Trends/Accuracy` spins forever and the branch under test never mounts. Clear it from the harness:
```tsx
useEffect(() => {
  dispatch(setDataKey({ key: 'schedulePredictionsLoading', value: false }));
}, [dispatch]);
```
Logged-out gating needs nothing: `userReducer.isValidSession` is already `false` on localhost.

What it proves: a client `router.push` to another data route changes the url and `dev.log` records
the `GET`, but the destination still renders its error state. A push to a route whose RSC payload
throws leaves the url unchanged, which looks exactly like a dead button. Check that case against the
unmodified component before blaming the diff.

Cleanup before committing: delete the harness folder **and** `.next/`, or `tsc --noEmit` fails on a
stale `.next/dev/types/validator.ts` that still imports the deleted page. `next dev` also leaves
`AGENTS.md`, `CLAUDE.md` and a modified `next-env.d.ts`.
