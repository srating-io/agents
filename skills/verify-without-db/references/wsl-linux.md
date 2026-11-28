# Linux-only code

`wsl.exe -d Ubuntu` works (there is also a `docker-desktop` distro). Its node is **v12.22.9**: no
type stripping, no `??`. Compile the one file first with the gui's TypeScript:
```sh
node ../gui/node_modules/typescript/bin/tsc <file>.ts --ignoreConfig --outDir <tmp> \
  --target ES2018 --module commonjs --types node --skipLibCheck
```
`--ignoreConfig` is required: tsc refuses a file list and a tsconfig together.

Run WSL from PowerShell, not Git Bash. Git Bash rewrites `/mnt/c/...` arguments into
`C:/Program Files/Git/mnt/c/...`, and eats a backslash from `\\.\pipe\...` values, so set Windows
pipe names inside the node script.
