# ListRow

## What it is for
A row for a list: a title, an optional subtitle, leading icon, value, badge and chevron. With `onPress` the whole row is one button; without it, plain text.

```tsx
import { ListRow } from '@holroyd/building-blocks/native';
```

## Props
- `title` (required), `subtitle`, `value`.
- `leading`: an `Icon` (`{ sf, md }`) or any node.
- `badge`: `BadgeProps` (`count`, `label`, `tone`).
- `chevron`, `onPress`, `selected`, `testID`.
- `disabled`: no press, nothing on press, reported to screen readers as disabled; muted words (never faded), on the disabled fill. Only a row with `onPress` can be disabled.

## Do and don't
**Do**
- Group rows in a `GroupedSection` with `MenuLine` between them.
- Let long words wrap.

**Don't**
- Don't draw a separator in the row; that is `MenuLine`'s job.
- Don't use `selected` as the only sign of choice on its own; it also looks different.

## Accessibility
With `onPress` it is a button, at least 44 pt tall (48 in Easy view), named "title, subtitle, value, badge name" in that order (the badge name is "count, label"), missing parts skipped. A pressable row given `selected` reports it on the button; on the web that is `aria-pressed` (true or false), and a row with no `selected` has none. Only a pressable row forces that height: a static row has no minimum height. Without `onPress` there is no button role and no merged node: title, subtitle, value and badge are separate screen reader stops in that order, and `selected` is spoken on the title on phones. On the web a selected static row carries `aria-current="true"` (the current item of a set; a static row is not a control, so a selected or pressed state does not fit), which a screen reader says as "current"; an unselected row carries none. It adds no role and no Tab stop, and the look is unchanged. The value has no physical alignment, so it flips with right-to-left. On a selected row the tint is `accentSoft`; the subtitle and value use ink instead of muted in any theme where muted on that tint falls under 4.5:1. Text scales and stays 17 or more in Easy view; the row has no fixed height.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 1.4.4 Resize Text; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Lists and tables
- Material 3: Lists

Stories: `src/native/stories/ListRow.stories.tsx` (Light, Dark, EasyView).
