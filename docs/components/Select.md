# Select

## What it is for
Choosing one thing from a short list (a sort order, a country, a size). It looks like a Field with its label above and the current choice inside. On a phone it opens a bottom sheet; on the web and on tablets it opens a list anchored under the trigger, flipping above when there is no room below. gluestack calls it `Select`.

```tsx
import { Select } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): the visible label above the trigger and the list's name.
- `value` (required) and `onChange(value)` (required): a controlled single choice.
- `options` (required): `{ value, label, detail?, disabled? }[]`. `detail` is a quiet second line.
- `placeholder`: shown while nothing is chosen (default "Choose").
- `error`: words under the trigger, announced as an alert; marks the trigger invalid. The error words are also the trigger's `accessibilityHint`, `aria-invalid` is true, and on the web `aria-describedby` points at the alert's id; an empty error gives none of that.
- `disabled`: the trigger cannot be opened; it reads as disabled to screen readers and takes the disabled fill and muted words. Shows nothing when pressed.
- `searchable`: a search field above the list that filters by label and announces how many are left.
- `closeLabel`, `searchLabel`, `resultsLabel(count)`: the component's own words (defaults "Close", "Search", "3 results").
- `testID`: the trigger's id; the list, sheet and rows derive theirs from it (`<id>-sheet`, `<id>-list`, `<id>-option-<value>`).

## Do and don't
**Do**
- Use it for 3 to about 30 options; add `searchable` past that.
- Show a plain `placeholder` and a clear `error` ("Pick one").
- Keep option words short; put the extra in `detail`.

**Don't**
- Don't use it for two options (use a Switch or Choice) or for picking several.
- Don't put an action in an option; options are values.
- Don't rely on the check mark alone to tell people what is chosen: the trigger always shows the current word.

## Accessibility
The trigger is a button on phones and a combobox on the web. Its name is "Label, current choice, collapsed" (or "expanded") and it carries the open state as well: `expanded` on iOS and Android, `aria-expanded` on the web (so a web screen reader may say the state twice, once in the name and once from `aria-expanded`). Every option row is a radio-like row with `selected` and `disabled` state (on the web an `option` with `aria-selected`, and `aria-disabled` when disabled), at least `theme.minTarget` tall; the chosen row also has a check mark, so it is not colour alone. Disabled options stay readable (not faded). The list always has a visible Close button. On the web, focus moves into the list on open and back to the trigger on close; ArrowDown, ArrowUp, Home, End move, Enter picks, Escape closes and typing a letter jumps to a match. Text scales with the phone's text size.

Standards:
- WCAG 2.2: 1.4.1 Use of Color; 2.1.1 Keyboard; 2.4.3 Focus Order; 3.3.1 Error Identification; 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Pickers
- Material 3: Menus

Stories: `src/native/stories/Select.stories.tsx` (Light, Dark).
