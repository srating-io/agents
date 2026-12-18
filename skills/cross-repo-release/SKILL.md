---
name: cross-repo-release
description: Orders a change that spans srating.io repos, covering shared packages, submodule pointers and the handoff of what the user must publish, push and run. Use when one change touches more than one repo or a shared package.
---

# Cross-repo change

Agents never push or publish, so a multi-repo change ends as local branches plus a list of steps
only the user can run. Land it in dependency order, and say exactly what each repo waits on.

## Order
1. **Shared packages**: `types`, `common`, `ts-utils`, `react-material-ui`, `react-material-icons`.
2. **Libraries embedded as submodules**, then the repos that embed them. A repo's own docs give its
   steps.
3. **Front ends**: `gui`, `srating.io-docs`, `react-material-ui-docs`.

Use the same branch name in every repo ([branch](../branch/SKILL.md)).

## Shared packages
Consumers install them from npm, not by path, so a consumer branch cannot compile against an
unpublished change. Expect exactly one error per new call site, such as
`Property 'x' does not exist`. Say so in the handoff; it is not a regression.
- Release is `npm version <patch|minor|major>` then `git push --follow-tags`, **only when the user
  asks**. A major bump in a peer also needs the consumer's `peerDependencies` range.
- To check before publishing, point a scratch `tsconfig` `paths` entry at the package worktree's
  `src`. `paths` do not merge, so repeat every existing entry. Never copy a build into a worktree's
  `node_modules`: it is a junction, so the copy lands in the main checkout.
- A green consumer typecheck does not prove a new prop is wired. Excess properties are only
  checked on fresh object literals, so a mapped array passes silently. Grep the installed `dist`
  with `grep -o … | wc -l`; bundles are one minified line, so `grep -c` reports 1.
- `react-material-ui`'s `prebuild` rewrites `src/index.ts` with LF. Drop that churn with
  `git checkout -- src/index.ts`.

## Submodule pointers
1. Edit a submodule through the [worktree](../worktree/SKILL.md) script's `--submodule <path>`,
   for the one clone you edit only: it creates the branch there, or continues it on a follow-up.
2. Move the pointer in the parent worktree: `git add <path>` with the nested worktree in place,
   or, for an empty folder, `git update-index --cacheinfo 160000,<sha>,<path>` and recreate the
   empty folder afterwards.
3. When one repo is embedded in several places, each is a separate clone. The branch lives only in
   the clone you edited; never create it in another, or the user deletes it once per clone. The
   other parents need only the sha: `update-index --cacheinfo` needs no objects in that clone. To
   build or run it there first, check it out detached:
   `git -C <other> fetch <edited clone> <branch>`, then
   `git -C <other> worktree add --detach <parent worktree>/<path> FETCH_HEAD`.
4. A pointer may only name a pushed commit. Until the user pushes the submodule's branch, the
   pointer commits resolve nowhere else; say so in the handoff, naming the one clone to push from.
   The other parents fetch the sha from origin on `git submodule update`.

## Handoff
One block per repo, in landing order:
```
types              feat/x   ready; user: npm version minor, git push --follow-tags
react-material-ui  feat/x   needs types >= 2.3.0
gui                feat/x   1 expected tsc error until types publishes
```
