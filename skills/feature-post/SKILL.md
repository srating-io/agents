---
name: feature-post
description: Decides whether finished work is a big user-facing feature and, if so, offers to draft a srating.io blog post about it, as a short changelog note or a full write-up. Use when wrapping up a large task, or when asked to announce a feature or write a changelog entry.
---

# Feature post

The gui blog doubles as the public changelog. Offering a post is a habit, not a rule: most work
gets none, and the user always decides.

## Is it big?
Offer a post only when all of these hold:
- A srating.io user can see or use it: a new page, tab or view, new data, a new sport or season, a
  public endpoint or integration (API, MCP), or a model change that moves published numbers.
- It fits in one sentence a fan would care about, such as "every game now shows how far each team
  traveled".
- It shipped in this task. Big features usually span repos (scraper, sports-api, gui).

Never for fixes, refactors, perf, internal tooling, agents docs, schema-only changes or pointer bumps.

## Steps
1. At the very end of the task, after commits and the handoff, check the bar above. If it fails,
   say nothing about posts.
2. Ask once and wait: **full post**, **short note**, or **skip**. Do not ask again in this task,
   and write nothing without a yes.
3. Read the gui repo's `AGENTS.md`, then open a gui worktree on `docs/<slug>-post`
   ([worktree](../worktree/SKILL.md)). The post is `blog/<slug>.md` and the URL is
   `/blog/<slug>`, so pick a short, readable slug.
4. Copy the frontmatter from the newest post in `blog/`, changing `title`, `excerpt` and `date`
   (`'YYYY-MM-DDT12:00:00.000Z'`, today). Keep `author`, `coverImage` and `ogImage` as they are.
   The first line of the body is `# <title>`.
5. Write the body:
   - **Short note**, 10 to 20 lines: what changed, why it matters, and where to find it.
   - **Full post**, 40 to 70 lines: an opening that says why it exists, `## What's there` as a list,
     `## An example` with one real game, team or player and a srating.io link, and
     `## How it's worked out` with the method and its caveats.
6. Add images only where they earn their place: [Images](#images).
7. Show the draft, apply the user's edits, then commit `docs(blog): <slug> post`
   ([commit](../commit/SKILL.md)), remove the worktree and hand off the branch.

## Voice
- First person, plain words, short sentences. Match the newest posts.
- Written for fans, not developers: no table, class, column or file names.
- Say where to click: **Matchup**, then **Info**.
- Every number and example comes from real data on the site or the public API. Never invent one,
  and drop a sentence rather than guess.

## Images
Posts stay mostly text. Add an image only for something the reader has to see, such as a map, a
table or a hidden detail row. Match the count to the feature: usually one, 2 or 3 for a big one such
as a new page. An image never replaces text, or splits two paragraphs that lean on each other.
- Save it as `public/static/images/blog/<slug>/<name>.webp` and put it on its own line, with real
  alt text and a one-line caption: `![alt](/static/images/blog/<slug>/<name>.webp "caption")`.
- Crop to the part that matters and check it at phone width. Aim for under 150 KB; convert with
  `sharp`, already in gui's `node_modules`.
- Default to a still. Animate, as a looping WebP under 1 MB, only to show an interaction.
- Capture signed out where possible: no names, picks or account details, and the OpenStreetMap
  map with its credit. Its numbers must match the post, or the caption gives its date.

## Never
- Push, publish or deploy the post. It ships with the next gui release.
- Edit or delete an existing post unless asked.

## Gotchas
- A `)` in an image caption ends the image there and spills the rest into the post.
- Posts sort by `date` as a string, so keep the full ISO form with the time and `Z`.
- Every file in `blog/` is listed as a post, so keep drafts, notes and images out of it.
- The post cannot link to a page that ships in the same release until that release is live. Say
  so in the handoff, so the user publishes them together.
