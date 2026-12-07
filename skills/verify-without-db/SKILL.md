---
name: verify-without-db
description: Exercises srating.io code paths on a machine with no database or API server, by stubbing the data layer or rendering in isolation, and never against production. Use when a change needs proving beyond a typecheck.
---

# Verify without a database

No database and no API server run on this machine, and server configs here point at the
**production** database. Running a server or a script "to see if it works" connects a test to
production. Stub the data layer instead, or render the piece in isolation.

## Pick the target
| Proving | Read |
| --- | --- |
| a gui helper across many inputs | [references/gui-helper.md](references/gui-helper.md) |
| a gui component on screen | [references/gui-harness-page.md](references/gui-harness-page.md) |
| Linux-only code such as `/proc` | [references/wsl-linux.md](references/wsl-linux.md) |
| anything else | the repo's own `.agents-local/testing.md`, which lists its targets |

## Rules
- Keep harnesses in a temp dir, or delete them before committing. They are checks, not deliverables.
- Assert on behavior: which writes would happen, what renders, what a request returns. Include
  the catastrophic case, such as an empty lookup map deciding what to delete.
- Prove a failure is yours: run the same harness against the unmodified file
  (`git show master:<file>`) before blaming the diff.
- Say what the harness did not cover. A stubbed path proves the logic, not the SQL.

## Gotchas
- `TZ=<zone> node …` is ignored on Windows except for `UTC`. A date test "in three zones" passes
  three times in local time. Pass a zone into the code under test instead, such as
  `Dates.getPartsInZone(value, 'America/New_York')`.
- Unlink any junction a harness made with `cmd //c rmdir <path>`, never `rm -rf`, which deletes
  the target's contents.
