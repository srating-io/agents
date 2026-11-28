# srating.io-docs (docs.srating.io)

The public API documentation. A fumadocs site: the app shell is a handful of files, and everything
users read is MDX under `content/`.

- [`conventions.md`](conventions.md) — the page template and how to add one

## Commands
- `npm run dev` / `npm run start` — port **3001**
- `npm run build`
- No tests, no lint script. Verify with `npx tsc --noEmit` and `npm run build`.

## Layout
```
content/               all documentation: MDX + meta.json
content/meta.json      top-level nav order (---Label--- entries are section separators)
content/<class>/       one folder per API class, with its own meta.json
app/layout.tsx         fumadocs layout + site metadata
app/[[...slug]]/       the single catch-all route for every page
app/api/search/        the search index
lib/source.ts          content loader
```

## Rules
- **Docs are served from the root, not `/docs`.** The public urls predate this site and are linked
  externally; changing the base url breaks every inbound link.
- A file in `content/` is invisible until it is listed in the nearest `meta.json`. That array is
  also the ordering.
- The page component and the layout must use the **same fumadocs layout variant**; mixing them
  breaks the chrome.
- Tailwind v4 is used here and only here, configured in CSS with `@source` globs — there is no
  config file. Do not carry it into the other apps.
- `.source/` and `next-env.d.ts` are generated and gitignored.
- The block at the top of this file is re-added by `next dev`; leave it in place.

## Accuracy
This is customer-facing reference material for a paid API. Every page states arguments, response
shapes and access rules that live in server code, and nothing checks the two against each other —
see [`conventions.md`](conventions.md) before documenting an endpoint.

## Deploy
Built and run under pm2 behind nginx at docs.srating.io. CI builds on push/PR to `master`.
