---
name: worktree
description: Creates an isolated git worktree on a new or continued local branch before any code is written, and removes it once the work is committed, using a script that handles setup and cleanup. Use when the plan skill chose a worktree, before the first file edit, and when finishing or handing off work.
---

# Worktree

When the [plan](../plan/SKILL.md) chose a worktree, every edit happens in it, so the user's own
checkout is never touched. The script
does the fiddly parts. Run it from the repo's **main checkout**; in a repo that mounts this one
the path is `.agents/skills/worktree/scripts/worktree.mjs`.

## Create
1. Pick the branch name: [branch](../branch/SKILL.md).
2. `node .agents/skills/worktree/scripts/worktree.mjs add <type>/<desc>`
   - a new branch starts from local `master`; an existing one is continued, never stacked on
   - when another checkout has that branch out, often the user reviewing it, the worktree starts
     detached at its tip. Commit as usual; `remove` fast-forwards the branch to your commits
   - junctions each ignored `node_modules` and copies `.env*` and `configuration.*`
   - `--submodule <path>` only when the change edits this repo and that submodule: it gets its own
     worktree on the same branch inside this one. Without it, submodule folders stay empty.
   - a change to the submodule alone: run `add` from the submodule's own checkout instead, so this
     repo gets no branch. The submodule may not mount `.agents`; call the script by absolute path.
3. Claude Code: `EnterWorktree` with the printed path. Do not use `EnterWorktree` to create
   one: it branches from the stale `origin/master` and names the branch itself.
   Other agents: work in the printed folder.

## Finish
1. Commit everything: [commit](../commit/SKILL.md).
2. Claude Code: `ExitWorktree` with `action: "keep"`. Never `remove`: it deletes the branch.
3. From the main checkout: `node .agents/skills/worktree/scripts/worktree.mjs remove <branch>`.
   It refuses while anything is uncommitted, fast-forwards a continued branch (with
   `merge --ff-only` where it is checked out), removes nested worktrees and links safely, and keeps
   every branch.
4. Report the branch name, per repo, for review.

Staying in one worktree across turns is fine while asked to keep coding. Remove it when that work
is done or ready for review. `list` shows every worktree with its state.

## When it refuses
| Message | Do |
| --- | --- |
| uncommitted changes | commit them, or ask the user; never discard work to unlock |
| still held | a shell or process has its cwd inside; move it out, rerun `remove` |
| run this from the main checkout | `cd` to the repo root shown by `git worktree list` |
| `<dir>` already exists | a worktree for that branch is open; keep working in it |
| moved since this worktree started | someone committed on the branch; `git rebase <branch>` in the worktree, rerun `remove` |
| could not fast-forward | the checkout holding it has local edits to the same files; ask the user, never stash or discard them |
| `--base` is gone | continue the branch by name instead of stacking a new one on it |

## Gotchas
- Read `.agents/` from the main checkout. Inside a worktree it is an empty submodule folder.
- Never junction or copy a whole submodule in: git in the worktree breaks, and writes through a
  junction land in the main checkout. Use `--submodule`.
- gui: Turbopack rejects the `node_modules` junction. Add
  `turbopack: { root: '<main checkout>/gui' }` to `next.config.ts` for the build and revert it
  before committing. `tsc` and `eslint` need nothing.
- A worktree-isolated session can only write inside the worktree it entered. For a change across
  repos, `add` each repo's worktree before entering one, then work in them through absolute paths.
- Never recursively delete a worktree folder yourself. A junction inside it leads to the real
  `node_modules`; `remove` unlinks junctions first.
