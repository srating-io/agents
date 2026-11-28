# react-material-ui-docs (ux.srating.io)

The documentation site and playground for `@esmalley/react-material-ui`. A small Next.js App Router
app: one page per component, each showing live examples beside the source that produced them.

It **dogfoods the library** — its own header, sidebar, drawer and theme switch are built from the
components being documented. No MDX, no content pipeline: every page is a handwritten `page.tsx`.

- [`conventions.md`](conventions.md) — the page template and how to add one

## Commands
- `npm run dev` / `npm run start` — port **3002**
- `npm run build`, `npm run cluster` (production, one worker per CPU)
- No tests, no lint script, no CI. Verify with `npx tsc --noEmit` and `npm run build`.

## Layout
```
app/layout.tsx         the only server component: metadata + #menu-root
app/contents.tsx       client shell — theme, baseline, header, sidebar, toast
app/<group>/<name>/    one page per component
components/Sidebar.tsx the nav tree — its `sections` array is the source of truth for ordering
components/Header.tsx  top bar and theme toggle
styles/global.css      the only css file: resets only
```

## Rules
- Adding a component to the library means adding a page here **and** a sidebar entry. A page
  without one is unreachable.
- Pages are `'use client'` and import only from the library, the icons and the utilities.
- Styling follows the library's rules — theme colours and the shared style helper. `global.css` is
  resets only.
- `#menu-root` must stay in `layout.tsx`; the library's overlays portal into it.
- The client shell renders nothing until mounted (to avoid a theme hydration mismatch), so **no
  content is in the SSR HTML** — don't add anything SEO-sensitive expecting otherwise.
- `next.config.ts` reads the installed library version and shells out to `git` **unguarded**, so
  the build fails outside a git checkout or before `npm install`.
- Ports are distinct across the local sites; keep 3002.

## Deploy
Built and run under pm2 behind nginx at ux.srating.io.
