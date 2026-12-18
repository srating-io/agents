# srating.io-agents

The single copy of everything an AI coding agent needs to work in a srating.io repo: the shared
rules, the git skills, and each project's architecture and conventions. It is mounted as a git
submodule at `.agents/` so the repos stop carrying pasted copies that drift apart.

```
AGENTS.md      the entry point: always-on rules, then a route to one doc by task or project
skills/        procedures, one folder per skill: SKILL.md, plus scripts/ or references/
conventions/   rules that span projects
projects/      one folder per repo: overview.md, plus its architecture, conventions and gotchas
```

An agent reads `AGENTS.md`, then only the file its task needs. Nothing else is loaded.

## Mounting it in a repo
Settle how the change is made first: [plan](skills/plan/SKILL.md).

1. Clear `.agents/`. Docs that already live under `projects/<repo>/` here are removed; docs a
   repo keeps for itself move to `.agents-local/` (`git mv` where tracked).
   ```sh
   git rm -r .agents          # where tracked; delete the folder where it is not
   ```
2. Add the submodule, tracking `master` with its pointer ignored (see [Staying current](#staying-current)).
   ```sh
   git submodule add -b master <url> .agents
   git config -f .gitmodules submodule..agents.ignore all
   ```
3. Replace the repo's `AGENTS.md` with the pointer. In `gui` and `srating.io-docs`, keep the
   `nextjs-agent-rules` block where it was, because `next dev` writes it back.
   ```markdown
   # AGENTS.md — <repo>

   Everything an agent needs for this repo lives in the `.agents/` submodule
   (github.com/srating-io/agents).

   1. Read `.agents/AGENTS.md`: the always-on rules, then a skill by task.
   2. Then `.agents/projects/<repo>/overview.md`: this repo's commands, layout and rules.

   If `.agents/` is empty, run `git submodule update --init --remote .agents`.
   ```
   A repo with `.agents-local/` keeps its own commands, layout and rules in `AGENTS.md`, under a
   short pointer to `.agents/AGENTS.md`, and links its `.agents-local/` files there.
4. Commit: `chore: mount shared agents submodule`.

A fresh clone needs `git submodule update --init --remote .agents`; plain `--init` checks out the
stale committed pointer. When a repo that mounts this is itself embedded as a submodule elsewhere,
a second, empty copy appears under it there. Leave it empty; the outer repo's copy is the one in use.

## Staying current
Every repo's `.gitmodules` sets `branch = master` and `ignore = all`: the checkout follows master,
and the committed pointer is never bumped, shown in `git status` or staged by `git add -A`.
[`scripts/sync.mjs`](scripts/sync.mjs) does the following:

```sh
node scripts/sync.mjs <folder holding the repos>
```
- fetches once per clone and fast-forwards every `.agents` checkout, nested submodules' and
  worktrees' included, to `origin/master`. A checkout on another branch, with local changes or
  with unpushed commits is skipped and reported, never moved.
- inits `.agents` in a top-level repo that never did, and mounts it into worktrees left empty.
- sets `submodule..agents.ignore all` in each repo's local config, for branches cut before
  `.gitmodules` said so.
- prints nothing when nothing changed, and does nothing offline.

Run it from a Claude Code `SessionStart` hook in `~/.claude/settings.json`, so every session starts
current. `worktree.mjs add` mounts `.agents` in new worktrees as a detached worktree of the main
checkout's copy; `remove` takes it away.

This repo is public. Docs about a private repo live in that repo's `.agents-local/`, and nothing
here names one.

## Changing a rule, a doc or a skill
1. Edit here, on a branch in a worktree, and hand the branch off for review.
2. Once it is merged and pushed, every repo picks it up on the next sync. No pointer commits.

Project docs describe code that lives in another repo, so a code change that makes one wrong needs
a branch here as well.

## Writing a skill
Skills follow the [Agent Skills](https://agentskills.io/specification) format, so the same files
are auto-discovered at `.agents/skills/` by Codex, Cursor, Gemini CLI and Copilot. Claude Code does
not scan that path and reaches them through the table in `AGENTS.md`.

- `skills/<name>/SKILL.md`. `name` is lowercase words joined by hyphens and equals the folder name.
- Frontmatter is `name` and `description` only, starting on line 1. No `allowed-tools`; its syntax
  differs between agents.
- The description is third person and says what the skill does, then "Use when …". It is the only
  part an auto-discovering agent sees before deciding to load the skill. Keep it under 300
  characters, and avoid `: ` inside it so the YAML stays valid unquoted.
- SKILL.md is 40 to 70 lines: numbered steps, the exact commands, a `Never` list and a `Gotchas`
  section. Write in the imperative and give one default rather than a menu.
- A procedure an agent would otherwise re-derive goes in `scripts/` as a node 24 file with no
  dependencies. Call git with `spawnSync('git', args)`, never through a shell, and exit non-zero
  with one line saying what to do. Test it against scratch repos before committing.
- Detail needed for only one case goes in `references/<case>.md`, one level deep, with a table in
  SKILL.md saying when to read each.
- Cut any line an agent would get right without being told. Every line is paid for on each load.
- Add the skill to the table in `AGENTS.md`, or Claude Code will never find it.

## Adding a project
Create `projects/<repo>/overview.md` with its commands, layout and rules, link any deeper docs from
it, and add a row to the project table in `AGENTS.md`. Traps that the code and types do not show go
in `gotchas.md`, each entry dated with the month it was verified.
