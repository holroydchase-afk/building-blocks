# Choice

## What it is for
A whole-row checkbox, radio or switch: the full row is the target, in the plain grouped style of the phone's own settings.

```tsx
import { Choice } from '@holroyd/building-blocks/native';
```

## Props
- `kind` (required): `checkbox`, `radio` or `switch`.
- `label` (required): the accessible name.
- `title` (required): the visible words. `detail`: a second, muted line.
- `checked` (required) and `onPress` (required).
- `disabled`: not tappable, title in the muted colour (never faded); use `detail` to say why.
- `busy`: presses are ignored and a spinner replaces the checkbox or radio mark; the words and size stay. A disabled choice shows muted title words (still readable, never faded).

## Do and don't
**Do**
- Put the row in a `GroupedSection` for a settings list.
- Make `title` and `label` the same words unless a screen reader needs more.

**Don't**
- Don't use a switch for an action; a switch is a setting that is on or off.
- Don't fade a disabled choice with opacity; explain it in `detail`.

## Accessibility
Role `checkbox`, `radio` or `switch` with the checked state (and `aria-checked` on the web). While `busy` it reports the busy state and ignores presses; on the web that is `aria-busy` (set only while busy). The row is at least 56 pt tall. A radio draws a ring at the end of the row: empty and muted when not picked, filled in the accent when picked. A checkbox draws an empty round mark, then a round mark with a check in the accent (outline symbols only, no filled square). A switch shows the word On or Off beside the control, so state is never color alone.

Standards:
- WCAG 2.2: 1.4.1 Use of Color; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Toggles
- Material 3: Checkbox; Radio button; Switch

Stories: `src/native/stories/Choice.stories.tsx` (Light, Dark, EasyView).
