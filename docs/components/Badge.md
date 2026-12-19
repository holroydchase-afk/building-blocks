# Badge

## What it is for
A small pill that says something is new: a count ("2", "99+" over 99) or, with no count, its label as a visible word. Never a bare dot. Not tappable.

```tsx
import { Badge } from '@holroyd/building-blocks/native';
```

## Props
- `count`: shown as a number when it is 1 or more; a fraction rounds down (2.9 shows 2). Zero, a negative, NaN and Infinity count as no count. Over 99 it reads "99+".
- `label`: required; there is no default wording. With no count it is the visible word in the pill; with a count it follows the number when spoken. With no label the badge renders nothing, whatever the count.
- `tone`: `accent` (default), `neutral` or `danger`.
- `testID`.

## Do and don't
**Do**
- Give a label that says what is new ("unread"); the app supplies the words.
- Put it before a chevron in a `ListRow` through its `badge` prop.

**Don't**
- Don't rely on colour alone; the number or the label is the cue.
- Don't make it a button.

## Accessibility
Not interactive. The spoken name is "count, label" when a count shows ("3, unread") and the label alone otherwise; a `ListRow` appends it to its own name. The pill text is the caption style in the semibold font (no `fontWeight`), and scales with the phone's text size but is capped at `LABEL_SCALE_CAP`, so the pill cannot push the row title off the screen; the title wraps. Text size is the caption style in standard view and 17 or more in Easy view. The pill always draws its words, so the tone colour is never the only cue. Text on the fill reaches 4.5:1 in every theme, mode and high-contrast set.

Standards:
- WCAG 2.2: 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 1.4.4 Resize Text
- Material 3: Badges

Stories: `src/native/stories/Badge.stories.tsx` (Light, Dark, EasyView).
