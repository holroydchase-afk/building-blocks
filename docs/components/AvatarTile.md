# AvatarTile

## What it is for
One choosable tile for a group of people: up to three avatars (initials) in a pill, the group's whole name below, and its count in words. Picked shows an accent edge, a tint and a check.

```tsx
import { AvatarTile } from '@holroyd/building-blocks/native';
<AvatarTile name="The Smiths" count={3} avatars={['Sam Smith', 'Jo Lee']} picked={false} across={3} onPress={toggle} />
```

## Props
- `name` (required): the group's whole name, shown under the avatars and first in the spoken name.
- `count` (required): how many people; shown and spoken in words ("3 people") only when it is a whole number above 0. A fraction is rounded down (1.5 reads "1 person"); 0, a negative number or a number that is not finite shows and says no count.
- `avatars` (required): people's names; up to three show as discs with the first letter of each name's last word.
- `picked` (required): whether the tile is chosen; shown with an accent edge, a tint and a check, and spoken.
- `onPress` (required): called when the tile is pressed.
- `across` (required): how many tiles share a row, a whole number, 1 or more (sets the tile's width). A fraction is rounded down; anything under 1, or not a finite number, is one tile to the row.
- `unit`: the count's word, singular and plural (default `['person', 'people']`).

## Do and don't
**Do** lay tiles out in a wrapping row and pass the same `across` to each. **Don't** rely on colour alone for picked: the check and the spoken name carry it.

## Accessibility
Role `button`. On iOS and Android it reports a `selected` state; on the web it is a toggle button (`aria-pressed`). Name: "<name>, <count words>, picked" or "not picked"; with no count to show (see `count`), "<name>, picked" or "not picked", and no count line is drawn. At least `theme.minTarget` (44 pt; 48 pt with Easy view on). A picked tile also shows a check mark and a thicker edge, so colour is not the only cue. The whole name is shown (a long word breaks rather than spills); the count word grows with text size.

Standards:
- WCAG 2.2: 1.4.1 Use of Color; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: Cards

Stories: `src/native/stories/Tiles.stories.tsx` (Light, Dark, EasyView).
