# MenuRow

## What it is for
A big list row that goes somewhere: an icon, a word, an optional count or value, and a chevron, all one target.

```tsx
import { MenuRow } from '@holroyd/building-blocks/native';
```

## Props
- `text` (required): the row's words and accessible name.
- `icon` (required): `{ sf, md }` symbol names.
- `count`: an accent count such as "2 new". `value`: a setting's state in words, such as "English".
- `onPress` (required), `testID`.
- `disabled`: no press, nothing on press, reported to screen readers as disabled; muted words (never faded).
- `busy`: presses are ignored, a spinner replaces the icon, label and size stay; reported to screen readers as busy.

## Do and don't
**Do**
- Group rows in a `GroupedSection`.
- Use `value` to show a setting's state in words.

**Don't**
- Don't use it for a setting you can change in place; use `Choice`.
- Don't leave out the words and rely on the icon.

## Accessibility
Role `button`. The accessible name is the words, then the count and value ("Messages, 2 new"). While `busy` the row reports the busy state and ignores presses; on the web that is `aria-busy` (set only while busy) next to `aria-disabled`, because react-native-web does not pass the phone's busy state to the page. The row is at least `theme.minTarget` + 12 tall: 56 pt, or 60 pt in Easy view.

Standards:
- WCAG 2.2: 2.5.3 Label in Name; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Lists and tables
- Material 3: Lists

Stories: `src/native/stories/MenuRow.stories.tsx` (Light, Dark, EasyView).
