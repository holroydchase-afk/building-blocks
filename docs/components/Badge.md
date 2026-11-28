# Badge

## What it is for
A small count pill ("2", "99+" over 99) or, with no count, a dot, that says something is new. Not tappable.

```tsx
import { Badge } from '@holroyd/building-blocks/native';
```

## Props
- `count`: shown as a number; 0, negative or not-a-number hides the badge. Over 99 it reads "99+".
- `label`: the spoken name. Required whenever the badge is shown; there is no default wording.
- `tone`: `accent` (default), `neutral` or `danger`.
- `testID`.

## Do and don't
**Do**
- Give a label that says what is new ("2 unread").
- Put it before a chevron in a `ListRow` through its `badge` prop.

**Don't**
- Don't rely on colour alone; the number or the label is the cue.
- Don't make it a button.

## Accessibility
Not interactive. The label is the accessibility label; the visible number stays. Text on the fill reaches 4.5:1 in every theme, mode and high-contrast set, and stays 17 or more in Easy view.

Stories: `src/native/stories/Badge.stories.tsx` (Light, Dark, EasyView).
