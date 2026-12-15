# SearchField

## What it is for
Drawn as a field, but it is one button (44 pt, 48 pt in Easy view): a tap opens search on another screen, where the typing happens. A quiet gray fill with the icon and words in gray, never the accent.

```tsx
import { SearchField } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): the visible words and the spoken name ("Search items").
- `hint`: what a tap does, read after the name. No default; omitted when not given.
- `onPress` (required).
- `testID`.
- `disabled`: no press, nothing on press, reported to screen readers as disabled; muted words (never faded), on the disabled fill.

## Do and don't
**Do**
- Name what is searched in `label`.
- Use `hint` when the result of a tap is not obvious ("Opens search").

**Don't**
- Don't expect to type inside it; it holds no text input.
- Don't colour it with the accent.

## Accessibility
A button with `label` as its name and `hint` as its hint. At least 44 pt tall, and 48 pt in Easy view. The label can wrap onto more lines and the field grows. Text scales with the phone's text size and stays 17 or more in Easy view; the muted words read at 4.5:1 on the fill in every theme and high contrast.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 1.4.4 Resize Text; 2.5.3 Label in Name; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Search fields
- Material 3: Search

Stories: `src/native/stories/SearchField.stories.tsx` (Light, Dark, EasyView).
