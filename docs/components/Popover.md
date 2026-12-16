# Popover

## What it is for
A small panel of anything (a sentence of help, a short form, a picture) that opens from one trigger and closes with it. On the web and on tablets it is anchored to the trigger and flips to stay on screen; on a phone it is a bottom sheet. It never depends on hover or touch-and-hold. gluestack calls this a `Popover`. For a list of actions use `Menu`; for choosing a value use `Select`.

```tsx
import { Popover } from '@holroyd/building-blocks/native';
```

## Props
- `trigger` (required): `{ label, icon? }` for a standard trigger, or a function `(open) => ReactNode` to draw your own.
- `children`: what the panel shows.
- `disabled`: the trigger cannot be opened and reads as disabled; a standard trigger turns muted (a trigger you draw yourself is yours to dim).
- `title`: a visible heading, and the panel's accessible name.
- `label`: the popover's name when there is no title (and the trigger's name when you draw it yourself; default "Popover").
- `placement`: `'bottom'` (default) or `'top'`, the side tried first. It flips when there is no room.
- `closeLabel`: the Close button's words (default "Close").
- `testID`: the trigger's id; the phone sheet is `<id>-sheet`, the anchored panel `<id>-list`.

## Do and don't
**Do**
- Keep it short; give it a `title` so it has a name.
- Put anything essential on the screen itself; the popover is for extra help.

**Don't**
- Don't open it on hover; it opens on press only.
- Don't nest popovers or put a long form in one (use a Modal).

## Accessibility
The trigger is a button named by its label that says whether the panel is open: `expanded` on iOS and Android, `aria-haspopup="dialog"` and `aria-expanded` on the web. The anchored panel is a `dialog` named by the title; the phone sheet is named the same. There is always a visible Close, at least `theme.minTarget` tall. Escape, a press outside or Close closes it and, on the web, focus returns to the trigger; focus enters the panel when it opens. Words are the theme's ink on its surface (4.5:1 or better in every theme and mode).

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 2.1.2 No Keyboard Trap; 2.4.3 Focus Order; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Popovers
- Material 3: Bottom sheets

Stories: `src/native/stories/Popover.stories.tsx` (Light, Dark).
