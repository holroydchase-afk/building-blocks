# Accordion

## What it is for
A stack of headers, each opening a body of content: questions and answers, grouped settings, long details kept out of the way. gluestack calls it `Accordion`. For a single always-visible group use `GroupedSection`.

```tsx
import { Accordion } from '@holroyd/building-blocks/native';
```

## Props
- `items` (required): `{ key, title, children, detail? }[]`. `title` is drawn and spoken; `detail` is a muted line under it.
- `multiple`: let several items stay open. Default: opening one closes the others.
- `defaultOpen`: keys open on first render (only the first counts unless `multiple`). Unknown keys are ignored.
- `testID`: parts are `${testID}-header-${key}`, `-body-${key}` and `-chevron-${key}`.

## Do and don't
**Do**
- Keep titles short and plain; they are the button's name.
- Let the body hold any content: it wraps and never clips.

**Don't**
- Don't put the one thing a person must read inside a closed item.
- Don't use it for two or three items that fit on screen.

## Accessibility
Each header is a button named by its title that says whether it is open: `expanded` on iOS and Android, `aria-expanded` on the web. It is at least `theme.minTarget` tall. The open body is a `region` named by the title. The chevron is decorative and rotates; with Reduce Motion nothing animates (no rotation tween, no height growth) and the state still changes. While opening, the body's height grows from 0, then it settles to a plain view so large text never clips. On the web Enter and Space press the header (it is a button), Arrow Down/Up move to the next or previous header (wrapping), Home and End go to the first or last. The focus ring uses `useWebFocusRing`.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 2.1.1 Keyboard; 2.3.3 Animation from Interactions; 2.4.7 Focus Visible; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Disclosure controls

Stories: `src/native/stories/Accordion.stories.tsx` (Light, Dark).
