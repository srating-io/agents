---
name: branch
description: Names and creates a local git branch cut from master for a srating.io repo, or continues the unmerged one a follow-up belongs to, and keeps it local. Use when starting any new piece of work, when asked to create or name a branch, or when the checkout is sitting on master or an unrelated branch.
---

# Branch

## Steps
1. Follow-up to work still on an unmerged local branch, such as more changes after a review: use
   that branch, and skip to step 3. Never cut a new branch on top of it.
2. Otherwise name it `<type>/<short-description>`: a [commit type](../commit/SKILL.md), then 2 to 5
   kebab-case words, such as `fix/duplicate-pregame-predictions`. If `git branch --list <name>`
   prints it for unrelated work, append `-2`.
   Base a new one on local `master`, never on the current `HEAD`, another feature branch or
   `origin/master`. A checkout can sit on an unrelated branch, and the remote is behind.
3. Open it with the worktree, since code is only written in one: the
   [worktree](../worktree/SKILL.md) script's `add <name>` creates a new branch from local `master`,
   or continues an existing one. Only when no worktree is involved: `git switch -c <name> master`,
   or `git switch <name>` to continue.

## Rules
- One branch per piece of work. A follow-up adds commits to it; it never gets a second branch
  stacked on top, even when the user has the first one checked out for review.
- A change that spans repos uses the same branch name in each one that has changes of its own. A repo
  whose only change would be a submodule pointer gets no branch; the user moves pointers.
- Hand finished work off as the branch name, per repo, for a human to check out and review.
- Never push a branch, open a PR, force-push, merge into `master`, or delete a branch or its commits.
- The only exception is a publish or release the user explicitly asks for, which may push a tag on
  `master`. The flow is in that project's overview. Never run one unprompted.
