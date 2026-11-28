# srating.io-docs — conventions

## Endpoint page template
Copy the nearest existing page. Every one has the same structure:

- frontmatter `title` — the **exact** server function name; it becomes the url segment
- frontmatter `description` — required; it is the meta description and the search snippet
- one sentence of prose
- `### Request` with the GET form, then the POST form
- `Response` with a real payload

Both request forms are always shown. Code fences use fumadocs meta to highlight the API-key line,
add a copy button and set a filename label.

Response samples are **real payloads** with real ids. Trim rows, never invent fields.

Cross-link other pages with root-relative links — the site is served from the root.

## Adding a page
1. Create the `.mdx`.
2. Add its name to the `pages` array in the nearest `meta.json`, in the position it should appear.
3. A new class folder also needs its own `meta.json` (with a sidebar `title`) and an entry in the
   top-level one.

Standard folder ordering is the overview, the single-row endpoint, the bulk endpoint, then the
custom functions. A `"---Label---"` entry renders as a section heading, not a link.

## Before documenting an endpoint
Check the server class first and confirm the function is actually reachable publicly:

- it is not on that class's blacklist,
- the class itself is not restricted (accounts, billing, auditing and internal tables never are),
- for a bulk-read page, the table is on the documented-read allowlist — otherwise the endpoint
  returns `access denied` no matter what the key holds,
- the sample response reflects what a normal paying key sees, after hidden, nulled and scrambled
  columns are applied.

## Things that are easy to get wrong
- **Only document the public API.** The site the app itself talks to uses different auth and a
  different allowlist; it is private and must not appear here.
- **HTTP status is not the error signal.** Almost every failure is a 200 with an `error` key in the
  body. An example that checks `response.ok` teaches the wrong thing.
- Keep the reference pages (errors, usage, rate limiting, request types, sports) in step with the
  server — they mirror constants and allowlists that can change without touching this repo.
- **A description is published even when its page is not indexed.** Fumadocs inlines the whole page
  tree — every title and description — into every page for the sidebar, so a noindexed page's
  description still ships inside indexed ones. Write every description as if it were public.
- Keep betting vocabulary (odds, money line, over/under, sportsbook) out of titles, descriptions and
  prose. Google Ads disapproved srating.io under its Online Gambling policy, and this site carries
  the Ads conversion tag. Literal JSON field names in a response sample are documentation and should
  stay accurate — it is the prose around them that has to be neutral.

## Keeping a page out of search
`generateMetadata` in `app/[[...slug]]/page.tsx` holds an explicit set of urls that receive
`robots: { index: false, follow: true }`. Add a url there rather than inventing frontmatter: there is
no `source.config.ts` in this repo and zod is not a declared dependency, so extending the page
schema costs more than it saves.

It must be a `meta robots` tag and **not** a `robots.txt` `Disallow`. A disallowed url is never
fetched, so the tag is never read, and the url can still surface in results without a snippet. Keep
`public/robots.txt` permissive so the tag is reachable. `follow: true` is deliberate — the crawler
still traverses links out of the page into the indexable docs.

## Styling
Tailwind v4 via the global stylesheet, with `@source` globs. If you add a directory containing
Tailwind classes, add a glob for it or the classes get purged. There is no config file, and no
other app here uses Tailwind.

## Generated
`.source/`, `next-env.d.ts`, `*.tsbuildinfo`, `.next/` are gitignored. Deleting `.source/` clears a
stale content index.
