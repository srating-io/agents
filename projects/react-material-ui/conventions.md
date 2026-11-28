# @esmalley/react-material-ui — conventions

## Component shape
```tsx
'use client';

import { useTheme } from '../contexts/themeContext.tsx';
import { Style } from '@esmalley/ts-utils';

export const Thing = (
  { title, disabled = false, style = {} }:
  { title: string; disabled?: boolean; style?: React.CSSProperties },
) => {
  const theme = useTheme();
  const cStyle: React.CSSProperties = { color: theme.text.primary, ...style };
  return <div className={Style.getStyleClassName(cStyle)}>{title}</div>;
};
```

- Named `const` arrow function, destructured props with the type inline. Use a named props
  interface only when it needs to be extended or reused — follow whichever the neighbouring file does.
- Caller `style` / `containerStyle` / `buttonStyle` is spread **last**, so it always wins.
- `ref` is a plain prop (React 19); avoid `forwardRef` unless generics force it.
- `'use client'` goes on the first line, above the imports.

## Imports
| Importing | Write |
| --- | --- |
| a `.tsx` component | `'../contexts/themeContext.tsx'` |
| a `.ts` module | `'./hooks/useInputLogic.js'` |
| an icon | a deep import, never the icon barrel |
| a utility | `'@esmalley/ts-utils'` |

The barrel generator applies the same rule. A wrong extension fails to resolve under `NodeNext`.

## Styling
Use `Style.getStyleClassName()` when you need pseudo-classes or nesting, a plain inline `style`
otherwise. Everything else is banned: no `.css` file, no CSS modules, no styled-components, no
Tailwind, no hardcoded colour, no z-index literal.

Colours, elevation shadows, contrast-safe text colours and the z-index scale all come from the
theme and the style utilities. Branch on the theme mode when light and dark need different
treatment.

## New inputs
Build on the shared input hooks rather than re-implementing focus, validation and label state.
Accept the form-level error handler so a save button can block on validation, and support both
controlled and uncontrolled use. Keep helper components `_`-prefixed so they stay out of the barrel.

## Adding a component
1. `src/<group>/<Name>.tsx` in the shape above.
2. Nothing else — the barrel regenerates.
3. Add a page to the docs site and a sidebar entry; an undocumented component is invisible.
4. Update the component list in `README.md`.

## Dependencies
`dependencies` stays empty. The peers are supplied by the consuming app so React and the theme are
never duplicated. Adding a runtime dependency would also silently not be bundled.

## Scope
Anything that knows about a domain — sports, seasons, an API, routing, app state — belongs in the
consuming app, not here.
