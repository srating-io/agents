---
name: plan
description: Asks the user whether a change is made in a new worktree, on a local branch, or as an uncommitted diff in the current checkout, and says what each means for commits and handoff. Use before editing any file in a srating.io repo.
---

# Plan

Decide **where** the work happens before the first edit, because it decides whether anything is
committed and what the user is handed. Ask once per task, and once per repo when a task spans repos.

## Steps
1. Look first: `git branch --show-current`, `git status --short` and `git worktree list` in each
   repo the task touches.
2. Say in 1 to 3 lines what will change and in which repos.
3. Ask the question below. In Claude Code use `AskUserQuestion`; elsewhere ask in chat and wait.
   Put what step 1 found in the question itself, such as "the checkout is on
   `fix/player-pointer` with 2 modified files".
4. Follow the matching row. Say the choice back in one line before starting.

**How should this work be done?**

| Choice | Where edits land | Commits | Hand off |
| --- | --- | --- | --- |
| 1. A worktree (default) | a new worktree on `<type>/<desc>` from local `master`, or on the unmerged branch a follow-up belongs to: [worktree](../worktree/SKILL.md) | yes, [commit](../commit/SKILL.md) before finishing | the branch name; the worktree removed |
| 2. A local branch | the current checkout, switched to a new `<type>/<desc>` from `master`, or to the follow-up's branch: [branch](../branch/SKILL.md) | yes | the branch name; the checkout left on it |
| 3. The current checkout | the files as they are, on whatever branch is checked out | **none** | the uncommitted diff, for the user to review and commit |

## Skip the question when
- The user already said which, in this task or in a standing instruction. "Work in the local
  diff, no commits" is choice 3.
- The task writes nothing, such as answering a question or reviewing.

## Rules
- Choice 2 needs a clean checkout. If `git status` shows changes, say so in the question and
  recommend choice 1 or 3 instead of switching over someone's work.
- Choice 3 never commits, stages only if asked, and never switches branches or stashes. Leave
  unrelated changes alone and list exactly which files you touched.
- Never change a choice mid-task without asking again.

## Gotchas
- Claude Code background sessions refuse edits outside a worktree until
  `"worktree": {"bgIsolation": "none"}` is in that repo's `.claude/settings.json`, and read it only
  when a session starts. For choices 2 and 3 in a background session, ask the user to add it first.
- For choice 2, nothing isolates the work from a dev server or editor running in that checkout.
