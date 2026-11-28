# A gui helper across many inputs

The gui has no test suite, so compile only the helper's import graph and run it under node.

1. A scratch dir in the worktree, deleted before committing, with its own `tsconfig.json`:
   `module: commonjs`, `moduleResolution: node10` plus `ignoreDeprecations: "6.0"` (TS 7 errors on
   `node` resolution and has no `baseUrl`; `paths` still resolve relative to the tsconfig),
   `rootDir: ".."`, `outDir: "./out"`, and `files: ["run.ts"]` so only the reachable graph compiles.
2. `paths` only steer typechecking; the emitted JS still `require`s `@/...` verbatim. Make the
   entry a hand-written `boot.cjs` that patches `Module._resolveFilename` to map `@/components/*`
   and friends into `outDir`, then requires the compiled `run.js`.
3. `gui/package.json` is `"type": "module"`, so CJS output dies with "exports is not defined". Put
   a `{ "type": "commonjs" }` package.json in `outDir`.
4. Stub awkward imports through `paths`:
   - `@/app/StoreProvider` pulls in the whole redux store
   - `@srating-io/common` ships ESM only, so restate the few constants used, such as `TERMINOLOGY_ID`
   - `@esmalley/ts-utils` is fine as is; it ships `dist/cjs`
5. A failing first compile can drop stray `.js` files next to the sources in
   `components/helpers/`. Check `git status` before committing.

Worth it for copy- and rule-derivation logic: it catches wording that only appears at an edge such
as `entries_per_user === 1`, and lets a regex assert that no banned betting vocabulary (listed in
the gui conventions) reaches a user-visible string.
