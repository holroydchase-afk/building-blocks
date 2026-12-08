# ButtonGroup

## What it is for
Buttons that share one outer edge, with square inner corners and thin dividers. Give it a `value` and it is a segmented toggle where exactly one item is selected ("Day, Week, Month"). Leave `value` out and it is a row of attached actions ("Cut, Copy, Paste"). shadcn calls it `ButtonGroup` (and `ToggleGroup` for the toggle); gluestack calls it `ButtonGroup`. For panels under tabs use `Tabs`, not this.

```tsx
import { ButtonGroup } from '@holroyd/building-blocks/native';

<ButtonGroup
  label="Range"
  items={[{ key: 'day', label: 'Day' }, { key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }]}
  value={range}
  onChange={setRange}
/>
```

## Props
- `label`: the group's accessible name.
- `items`: `{ key, label, icon?, disabled?, onPress? }[]`. With no items it draws nothing.
- `value`: the selected key. Passing it makes the group a toggle, even if no key matches (then nothing is selected).
- `onChange`: called with the key when a different item is chosen. Choosing the selected item again does nothing.
- `testID`: the group's id (default `button-group`). Items are `<id>-item-<key>`.

## Do and don't
**Do**
- Keep labels short; they wrap rather than clip, and every item stays at least 44 pt tall.
- Use it for two to five choices.

**Don't**
- Don't mix toggle and action items in one group.
- Don't rely on colour: the selected item also has a fill and heavier words.

## Accessibility
A toggle is a radio group with one radio per item and the selected state set; actions are a group of buttons. Disabled items stay readable. On the web there is one tab stop; ArrowLeft and ArrowRight move between items (swapped in right-to-left), wrapping and skipping disabled ones. In a toggle they also select; in actions they only move. Home and End jump to the first and last enabled item.

Stories: `src/native/stories/ButtonGroup.stories.tsx` (Light, Dark).
