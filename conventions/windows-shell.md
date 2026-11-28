# Shell and file edits on this Windows machine

Read before scripting a file edit, or when a command's output looks impossible.

## Line endings
Most repos here, `gui` and the package repos among them, set `core.autocrlf=true`: the working tree is CRLF and the repo stores LF.
- A multi-line anchor written with `\n` silently fails to match a `\r\n` file. "Anchor not found"
  on text plainly in the file is this, not a wrong anchor.
- No shell tool here shows CRLF. `grep -c` for a carriage return prints 0 and `cat -A` shows a
  plain `$` on a CRLF file, and Git Bash's `sed` strips the CR from its output. The only reliable
  check is node: `readFileSync(f, 'utf8').includes('\r\n')`. Do it before writing an anchor.
- `sed -i` rewrites every file it touches to LF, even with no match. The commit stays clean, but
  every later git command warns "LF will be replaced by CRLF". Target named files, never a glob.
- The `Edit` tool preserves CRLF. A file created with `Write` lands as LF, which git normalizes.
- For scripted edits: read, split on `\r\n`, apply anchors, join back with `\r\n`, and throw when
  an anchor matches zero times or more than once. `$`-anchored regexes fail on the trailing CR.
- `Write` strips trailing whitespace, so an anchor copied into a script can lose a trailing space
  the file really has. When that keeps failing, edit by line range, bottom-up.
- Never put an escaped carriage return in a replacement string; describe it in words, or build it
  with `String.fromCharCode(13)`.

## Backslashes
- A quoted heredoc (`cat > f <<'EOF'`) in the Bash tool still collapses `\\` to `\`, and so does a
  `node -e '...'` string. It once turned `` new RegExp(`\\b${w}\\b`) `` into a backspace character:
  a profanity filter that compiled, typechecked and matched nothing. Write backslash content with
  the `Write` tool, or build it with `String.fromCharCode(92)`, then count the backslashes in the
  written file and run the behavior.
- In `str.replace(a, b)`, `$&` in `b` expands to the match. Use `split(a).join(b)` for such text.

## Tools
- `python` and `python3` are Microsoft Store stubs. `py` works (3.10, with `bs4`); so does node 24.
- Git Bash and PowerShell keep separate working directories. A worktree is held by whichever one
  is still inside it.
- Git Bash rewrites `/mnt/c/...` arguments into a Git path and eats backslashes from
  `\\.\pipe\...` values; run WSL and pipe-name code from PowerShell.
- `cmd //c "mklink /J ..."` from Git Bash loses its backslashes. Make junctions with node
  `fs.symlinkSync(target, path, 'junction')` or PowerShell `New-Item -ItemType Junction`.
- Remove a junction with `cmd //c rmdir <path>` or `(Get-Item <path> -Force).Delete()`. `rm -rf`
  follows it and deletes the target's contents.
