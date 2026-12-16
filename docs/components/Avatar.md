# Avatar

## What it is for
A person's picture, or their letters on a soft accent disc when there is no picture. gluestack calls it `Avatar`. `AvatarTile` is a different thing: a choosable tile for a group of people.

```tsx
import { Avatar } from '@holroyd/building-blocks/native';
```

## Props
- `name` (required): the spoken label, and where the letters come from (the first letter of the first two words).
- `src`: a picture address. If it is missing or fails to load, the letters show.
- `size`: `sm`, `md` (default) or `lg`.
- `status`: a word such as "Online". Draws a dot and is added to the spoken label ("Ada Lovelace, Online").
- `onPress`: makes the avatar a button named by `name`.
- `decorative`: hide it from screen readers when the name is drawn right beside it. It is ignored when `onPress` is set (a button is never hidden), and a dev build warns once.
- `testID`: an id for tests.

## Do and don't
**Do**
- Set `decorative` when a name is written next to the avatar, so it is not read twice.
- Give `status` as a word; the dot is only a hint.

**Don't**
- Don't put a person's picture address in logs or analytics.
- Don't rely on the dot's color; the word in the label carries the status.
- Don't set `decorative` on an avatar with `onPress`: it has no effect there, and a dev build warns.

## Accessibility
Without `onPress` the avatar is one element named by `name` with no role. With `onPress` it is a button named by `name`, even when `decorative` is set (decorative only hides an avatar without `onPress`), and at least `theme.minTarget` (44 pt) in both directions, even for `sm`. The letters are 4.5:1 on their fill in every theme and mode (7:1 in a high-contrast set, where the disc falls back to a plainer fill if the soft accent cannot reach it). The letters scale with the phone's text size up to a cap so they stay inside the disc. On the web a pressable avatar shows a focus ring. A `status` word is part of the spoken name, so the dot is never the only cue.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 2.4.7 Focus Visible; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Image views

Stories: `src/native/stories/Avatar.stories.tsx` (Light, Dark).
