# react-material-icons — conventions

## What you may edit
| File | Purpose |
| --- | --- |
| `build.sh` | the whole generation pipeline, including the `Icon.tsx` heredoc |
| `template.cjs` | the emitted component shape and the naming rules |
| `svgr.config.cjs` | how SVGs are transformed (currentColor, svgo, memo, props) |
| `src/utils/Icon.tsx` | the runtime wrapper — **also change the heredoc in `build.sh`** |
| `build.mjs`, `scripts/` | bundling and the loader map |

Everything else under `src/` is regenerated and any edit is lost.

## Consuming
Deep-import a single icon rather than the barrel:
```tsx
import Send from '@esmalley/react-material-icons/Send';
```
Both a default and a named export exist per module. Use the loader map when the icon name is only
known at runtime.

Props are `size`, `color`, and any SVG attribute. Both shorthands just land in `style`, which the
caller's own `style` overrides. Icons inherit the surrounding text colour when neither is given.

Icons are memoised, so avoid passing a fresh inline `style` object on every render in a hot list.

They contain no hooks or browser APIs, so they render fine inside a server component.

## Changing rendering behaviour
Prefer `svgr.config.cjs` (applies to the SVG itself) or `Icon.tsx` (applies to the wrapper) over
`template.cjs`. Any of the three requires a full rebuild to take effect, which also pulls the
latest upstream icon set — run it deliberately, not to smoke-test an unrelated change.

## Breaking changes
Consumers import by name. Anything that alters generated names — the PascalCase rule, the digit
prefix, the collision suffix — silently breaks imports across every app. Treat a naming change as
a major version.
