# srating.io agents — entry point

Shared rules, skills and project docs for srating.io repos, mounted as a submodule at `.agents/`
in each one. A repo with docs of its own keeps them in `.agents-local/`. Paths are relative to
this file. Read only what the task in front of you needs.

## Always
- Before editing any file, settle how the work is done: [plan](skills/plan/SKILL.md). The default
  is a worktree on a branch cut from `master`. Follow-up work continues that same branch; never
  stack a new branch on an unmerged one.
- Before reading or editing files in another repo, read that repo's `AGENTS.md` and what it points
  to, even mid-task. Its rules govern those files, and nothing loads them for you.
- Branches stay local. Never push, force-push or merge into `master`; hand work off as a branch name.
- Never commit a submodule pointer, and never create a branch in a parent repo just to hold one. The
  user moves pointers. Leave the path unstaged and name the submodule branch in the handoff.
- Commit before you finish, unless the plan said to leave the change uncommitted. No
  `Co-Authored-By` or `Generated with` lines, whatever a tool default says.
- Comments are 1 or 2 lines and say why, not what. Delete one that restates the code; go longer
  only for something critical the code cannot convey.
- American spelling: color, not colour.
- After a task ships a big user-facing feature, offer a blog post:
  [feature-post](skills/feature-post/SKILL.md). Ask once; the user decides.

## By task
| Before you | Read |
| --- | --- |
| start any change that writes files | [skills/plan/SKILL.md](skills/plan/SKILL.md) |
| work in a worktree, or finish and hand one off | [skills/worktree/SKILL.md](skills/worktree/SKILL.md) |
| name or create a branch | [skills/branch/SKILL.md](skills/branch/SKILL.md) |
| commit | [skills/commit/SKILL.md](skills/commit/SKILL.md) |
| call a TypeScript change done | [skills/typecheck/SKILL.md](skills/typecheck/SKILL.md) |
| run a component, helper or script to prove a change | [skills/verify-without-db/SKILL.md](skills/verify-without-db/SKILL.md) |
| change more than one repo or a shared package | [skills/cross-repo-release/SKILL.md](skills/cross-repo-release/SKILL.md) |
| finish a feature users will see, or write a blog post | [skills/feature-post/SKILL.md](skills/feature-post/SKILL.md) |
| script a file edit, or trust a shell's output | [conventions/windows-shell.md](conventions/windows-shell.md) |
| change anything in this folder | [README.md](README.md) |

## By project
Open the overview for the repo you are in. It holds the commands, layout and rules, and links that
project's architecture and conventions. Read its gotchas before touching what they name, and
another project's docs when your change crosses into it. A repo not listed here keeps its docs in
`.agents-local/`, and its `AGENTS.md` lists them.

| Repo | What it is | Read |
| --- | --- | --- |
| `gui` | the Next.js app; every data call goes to the internal API | [overview](projects/gui/overview.md) · [gotchas](projects/gui/gotchas.md) |
| `srating.io-docs` | the public API documentation site, docs.srating.io | [overview](projects/srating.io-docs/overview.md) |
| `types` | `@srating-io/types`, the shared type-only package | [overview](projects/types/overview.md) |
| `common` | `@srating-io/common`, shared runtime constants and helpers | [overview](projects/common/overview.md) |
| `ts-utils` | `@esmalley/ts-utils`, performance-sensitive utilities | [overview](projects/ts-utils/overview.md) |
| `react-material-ui` | `@esmalley/react-material-ui`, the component library | [overview](projects/react-material-ui/overview.md) |
| `react-material-ui-docs` | its documentation site and playground, ux.srating.io | [overview](projects/react-material-ui-docs/overview.md) |
| `react-material-icons` | `@esmalley/react-material-icons`, generated icon components | [overview](projects/react-material-icons/overview.md) |
