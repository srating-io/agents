---
name: branch
description: Names and creates a local git branch cut from master for a srating.io repo, and keeps it local. Use when starting any new piece of work, when asked to create or name a branch, or when the checkout is sitting on master or an unrelated branch.
---

# Branch

## Steps
1. Name it `<type>/<short-description>`: a [commit type](../commit/SKILL.md), then 2 to 5
   kebab-case words, such as `fix/duplicate-pregame-predictions`. If `git branch --list <name>`
   prints it, append `-2`.
2. Base it on local `master`, never on the current `HEAD` and never on `origin/master`. A checkout
   can sit on an unrelated feature branch, and the remote is behind because work is not pushed.
3. Create it with the worktree, since code is only written in one: the
   [worktree](../worktree/SKILL.md) script's `add <name>` creates the branch, checks the name and
   bases it on local `master`. Only when no worktree is involved: `git switch -c <name> master`.

## Rules
- Continuing work on an unmerged local branch is the one case for another base. Name it in the handoff.
- A change that spans repos uses the same branch name in each one.
- Hand finished work off as the branch name, per repo, for a human to check out and review.
- Never push a branch, open a PR, force-push, merge into `master`, or delete a branch or its commits.
- The only exception is a publish or release the user explicitly asks for, which may push a tag on
  `master`. The flow is in that project's overview. Never run one unprompted.
