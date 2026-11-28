# react-material-ui-docs — conventions

## Page template
Every component page has the same structure. Copy the nearest existing one.

```tsx
'use client';

import { Button, CodeBlock, Columns, Divider, Typography } from '@esmalley/react-material-ui';

export default function Page() {
  return (
    <div style={{ padding: 20 }}>
      <Typography type='h5' style={{ marginBottom: 20 }}>Button</Typography>
      <Typography type='body1' style={{ marginBottom: 10 }}>
        One or two sentences on what it is for.
      </Typography>

      {/* per feature: h6 heading → live examples in Columns → CodeBlock → Divider */}
    </div>
  );
}
```

Every example appears **twice**: the live component, then a code block with the same snippet.
Nothing keeps them in sync — the build type-checks the live JSX but not the string. When a
component's props change, edit both halves of every affected block.

Code blocks strip their own indentation, so the template literal can stay indented with the JSX.

## Adding a page
1. `app/<group>/<name>/page.tsx`.
2. Add it to the `sections` array in `components/Sidebar.tsx`, in the position it should appear.
   Nested entries become `/<group>/<name>`; a bare entry is a top-level link. If you add a new
   group that should start expanded, add it to the default-expanded set as well.

## Styling
Theme colours via `useTheme()`, and the shared style helper when you need pseudo-selectors.
`styles/global.css` is resets only. No CSS framework — and in particular do not bring Tailwind
into this app.

## Client/server split
`app/layout.tsx` is the only server component. Everything below it is client-rendered and gated on
mount, so nothing reaches the SSR HTML. Keep `#menu-root` in the layout for the library's portals.

## Theme
The client shell owns the mode and exports the setter that the header calls. Initial value is
`localStorage`, falling back to the OS preference, defaulting to dark.

## Build gotcha
`next.config.ts` resolves the installed library's `package.json` and runs `git` commands without a
try/catch. A build failing there means no git checkout, or dependencies not installed — not a
problem with the page you just wrote.
