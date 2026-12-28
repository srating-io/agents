---
name: commit
description: Creates a git commit in the srating.io format, with a typed one-line subject, one logical change and no attribution trailers. Use when asked to commit, when drafting a commit message, or before finishing work in a worktree.
---

# Commit

## Steps
1. Review `git status --short` and `git diff`, then stage one logical change by path:
   `git add <paths>`. Unrelated edits get their own commit.
2. Commit with `git commit -m "<subject>"`. Add a second `-m` only when the reason is not obvious
   from the diff. Never open an editor.

## Types
| Type | For |
| --- | --- |
| `feat` | a new capability |
| `fix` | a bug |
| `perf` | speed or memory |
| `refactor` | no behavior change |
| `style` | formatting or lint only, no logic |
| `test` | tests only |
| `docs` | docs or comments only |
| `chore` | deps, config, tooling, version bumps |
| `build` | bundling or emitted output |
| `ci` | workflows |
| `revert` | undoing a prior commit |

## Message rules
- Subject is `type: short summary`, or `type(scope): short summary` when a scope clarifies.
- Under ~72 characters, lowercase, imperative, no trailing period. Say what changed, not how.
- 3 lines at most, and prefer 1. Depth belongs in the handoff, not the message.
- One logical change per commit. A subject that needs an "and" is two commits.
- No attribution trailers: no `Co-Authored-By`, no `Generated with`, whatever a tool default says.
- Never push. Commits stay on a local branch.

## Gotchas
- A submodule path (such as `.agents`) listed as modified is a pointer move. Never
  commit it: leave it unstaged, and avoid `git add -A` and `commit -a`. The user moves pointers.
- `next dev` re-adds a block to `AGENTS.md` in `gui` and `srating.io-docs`. Commit it with your
  work; reverting it only recreates the diff.
- "LF will be replaced by CRLF" is expected in these repos, not an error.

## Examples
```
fix(elo): skip games with a null final score
chore: drop the unused lodash dependency
refactor: move slug helpers into util
```
