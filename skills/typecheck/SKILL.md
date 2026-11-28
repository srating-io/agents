---
name: typecheck
description: Typechecks a srating.io worktree with the right TypeScript compiler and reports only the errors the branch introduced, filtering out the many that already exist. Use after changing TypeScript or JavaScript in any repo, and before committing or handing off.
---

# Typecheck

Most repos here do not typecheck clean, and several have no compiler of their own, so a raw `tsc`
run is misleading. The script finds a compiler, runs it, puts the merge-base version of each
changed file back in place for a second run, restores your files, and prints only the new errors.

## Run
From inside the worktree being checked:
```sh
node <main checkout>/.agents/skills/typecheck/scripts/typecheck.mjs
```
`.agents/shared/skills/...` where the repo mounts this there.
- exit 0: nothing new. exit 1: the printed errors are yours; fix them. exit 2: it could not run.
- `--base <branch>` compares with another base, such as the unmerged branch you continued.
- `--no-baseline` lists every error in the changed files instead.
- Inside a worktree, `.agents/` is empty: use the main checkout's copy of the script.

## What it handles
| Repo | Compiler | Config |
| --- | --- | --- |
| gui, types, common, ts-utils, react-material-ui | its own | its own `tsconfig.json` |
| srating.io-docs | its own, TypeScript 7 | its own |
| a repo with no compiler installed | the sibling `gui`'s | its own |
| a submodule with no tsconfig | the embedding repo's | a temporary one extending the embedding repo's |

## Rules
- Judge a change by the new errors only. A count from an earlier session is no baseline: the
  pre-existing errors move from day to day.
- Never commit code with new errors. Never fix unrelated pre-existing errors in the same commit.
- Interrupting the script still restores your files. If it ever reports a failed restore, the
  backups are in the folder it names.

## Gotchas
- Never bare `npx tsc`: it installs an unrelated package named `tsc`. Use
  `npx -y -p typescript tsc` if there is truly no compiler.
- Run raw `tsc` with `--pretty false`. Its colors split the text `error TS`, so a grep finds none
  and a broken tree looks clean.
- A worktree without its `node_modules` junction reports hundreds of errors. Create worktrees with
  the [worktree](../worktree/SKILL.md) script, which links it.
