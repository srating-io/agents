# srating.io-gui

- [`architecture.md`](architecture.md) — how the app is put together
- [`conventions.md`](conventions.md) — patterns to follow when adding to it

## Commands
- `npm run dev` - dev server on port 3000 with Turbopack
- `npm run build` - production build
- `npm run start` - production server on port 3000
- `npm run analyze` - bundle analysis build (the analyzer is currently disabled in `next.config.ts`)
- `npm run cluster` - clustered production server (uses `server.js`), what pm2 runs
- `npm run build-live` - live deployment script (uses `builder.js`, swaps `live/` dir)
- `npm run standalone` - runs `.next/standalone/server.js` via `starter.js`; non-functional while
  `output: 'standalone'` is commented out

## Environment
- Requires `.env.local` with `SERVER_SECRET` (unrestricted API key) or all API calls fail
- Env vars in README `.env.local` template are the canonical set
- Config files `configuration.js`, `serverConfig.*`, `clientConfig.*` are gitignored

## Architecture
- **Next.js 16** with App Router, `export const dynamic = 'force-dynamic'` in root layout
- **`"type": "module"`** - all `.js` files use ESM `import` syntax
- **TypeScript**: `strict: false` but `strictNullChecks: true`
- **External API server** - this is only the GUI. All data calls go to a separate API via:
  - `clientAPI` (client-side, `components/clientAPI.ts`) - reads session/secret/kryptos from Redux + sessionStorage/localStorage, sends as headers
  - `serverAPI` (server-side, `components/serverAPI.ts`) - uses `SERVER_SECRET` from env
  - Both POST JSON with `{ class, function, arguments }` RPC pattern to the API server
  - The README calls these `useClientAPI` / `useServerAPI`; those names do not exist and neither is a hook
- **Sports**: the `[sport]` route segment resolves `cbb`, `cfb` and `nba` in `Surface.tsx`; the
  segment itself comes from the organization's `code`, so routes are sport-agnostic
- **Surface abstraction**: `Surface/` contains page components extending `Surface.tsx` base class which resolves sport/organization/division/season

## UI
- Build from `@esmalley/react-material-ui` first; only write a component from scratch, in
  `components/generic/`, when nothing there fits. Icons come from `@esmalley/react-material-icons`.
- Do not use external UI libraries like MUI or Radix unless asked.
- Follow Material design spec.

## Redux
- Redux Toolkit with 22 slices in `redux/features/`, all built on `components/helpers/State.ts`
- Typed hooks in `redux/hooks.ts`: `useAppDispatch`, `useAppSelector`, `useAppStore`
- **Adding a new slice requires also updating `LayoutWrapper` useEffect** (comment in `redux/store.ts:26`)

## Blog
- Posts are markdown in `blog/<slug>.md`, served at `/blog/<slug>` through `lib/blog.ts`. It is
  also the public changelog; write one with [feature-post](../../skills/feature-post/SKILL.md).

## Path Aliases
`@/components/*`, `@/redux/*`, `@/lib/*`, `@/contexts/*`, `@/app/*`, `@/types/*`

## Testing
- **There is no test suite.** jest/ts-jest are not installed and there is no `test` script.
- Verify changes with `npx tsc --noEmit`, `npx eslint .` and `npm run build`.

## Linting
- ESLint 9 flat config (`eslint.config.mjs`)
- `eslint-plugin-react` and `eslint-plugin-react-hooks` are **disabled** (false positives)
- Max line length 200, 2-space indent, single quotes, semicolons required
- `no-console: warn`, `no-unused-vars: warn`
- `<Profiler>` wrappers and their `console.log` `onRender` callbacks are intentional performance
  instrumentation, not leftover debug code. **Keep them, and keep the `no-console` warnings they
  raise.** Do not remove them as cleanup. They live in `Games/Contents/ClientWrapper.tsx`,
  `Game/Contents/Boxscore/Client.tsx`, `Game/Contents/Matchup/Client.tsx` and
  `Player/Contents/Gamelog/Client.tsx`.

## Known Quirks
- May need to delete `.next/` and `node_modules/` before rebuilding if things break
- CI: GitHub Actions on push/PR to `master`, Node 20, runs `npm ci` then `npm run build`
- `npm ci --omit=dev` cannot be used: `next.config.ts` is TypeScript, so the build needs
  `typescript` and the `@types/*` packages, which are devDependencies
