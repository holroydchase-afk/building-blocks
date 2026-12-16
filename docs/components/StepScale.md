# StepScale

## What it is for
An ordered ladder of numbered, described levels where one is picked: impact from low to severe, effort from 1 to 5. Each row has its number, a label and a short description. It can also show a level without letting it change. For a flow's progress use `Stepper`; for one option in a form use `Choice`; for stars use `Rating`.

```tsx
import { StepScale } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): names the group and is drawn above the rows.
- `steps` (required): `{ key, label, description? }[]` in order. The number is the position, 1-based. An empty list draws the label only.
- `value`: the key of the selected step. A missing or unknown key selects nothing.
- `onChange`: called with the key of a pressed step. Pressing the selected step calls nothing.
- `readOnly`: shows the scale at normal contrast with nothing pressable; on iOS and Android the selected row is still announced as selected.
- `disabled`: dimmed and not pressable. If both are set, `disabled` wins.
- `testID`.

## Do and don't
**Do**
- Keep each description to a line or two; it wraps and is never cut off.
- Use `readOnly` to show a saved answer, and `disabled` only when the answer cannot be changed for now.

**Don't**
- Don't use it for more than about seven levels.
- Don't count on the colour: the selected row also has a check, a filled number, a thicker edge and bold words.

## Accessibility
A radio group named by `label`; when the scale can change (or is `disabled`), each row is a radio named "n, label, description" with its checked state. With `readOnly` nothing can be pressed and the value cannot change. On the web it is a read-only radio group: the group carries `aria-readonly="true"` and each row is a radio with the same name and `aria-checked` (true only on the selected row). It stays reachable by keyboard: the selected row (or the first, when none) is the one Tab stop, ArrowDown and ArrowUp move focus to the next and previous row, Home and End to the first and last, with no wrap, and none of them (nor Space or Enter) changes the selected row; a focused read-only row draws the same focus outline as below. On iOS and Android the rows are plain items with the same names, not radios, and the selected one says selected. The selected row is marked by a check mark, a filled badge, a 2 wide border and a bold label as well as colour. Rows are at least the theme's minimum target tall and grow with the text size. When the scale can change, on the web only the selected row (or the first, when none) is in the tab order; ArrowDown and ArrowUp pick and focus the next and previous row, Home and End the first and last, with no wrap. A focused row, selected or not, draws a 2 pt outline 2 pt outside its edge in the theme's focus-ring colour (3:1 against the page) and turns its edge the same colour; the edge keeps its width, so the row does not change size. iOS and Android keep their own focus look.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 1.4.1 Use of Color; 2.1.1 Keyboard; 2.4.7 Focus Visible; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Material 3: Radio button

Stories: `src/native/stories/StepScale.stories.tsx` (Light, Dark).
