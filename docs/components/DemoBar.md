# DemoBar

## What it is for
A slim bar at the top of a public demo that says "this is a demo". Collapsed it is one row: an optional way back, a badge, a short note and Details. Details opens a drawer that pushes the page down and holds whatever the app puts there, such as the standard copy, a reset button and a way back. It sits beside `Banner` but stays in the page flow and never covers content.

```tsx
import { DemoBar } from '@holroyd/building-blocks/native';
```

## Props
- `backLabel` and `onBack`: the way back. Shown only with `onBack`, drawn "← label".
- `badge`: the badge word, default `DEMO`, real capitals.
- `note`: shown from 600 wide. `shortNote`: shown from 430 wide. Below 430 no note is shown.
- `detailsLabel` (default "Details") and `detailsA11yLabel` (default "Demo details").
- `expanded`, `defaultExpanded`, `onExpandedChange`: controlled or uncontrolled.
- `restoredMessage`: a headline at the top of the drawer, for example after a reset.
- `children`: the drawer's content.

## Do and don't
**Do**
- Keep the note to a few words and put the explanation in the drawer.
- Put a way to reset the demo in the drawer, and ask before wiping data.

**Don't**
- Don't use it in the real product; it is for the public demo build only.
- Don't make it sticky: it is one row and scrolls away.

## Accessibility
- The bar is a region named "Demo". Details is a button with `aria-expanded` and `aria-controls` pointing at the drawer.
- Escape closes the drawer on the web and puts focus back on Details.
- The row is one target tall (`theme.minTarget`). The badge is real capitals, not small caps.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 2.1.1 Keyboard; 2.4.3 Focus Order; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Disclosure controls
