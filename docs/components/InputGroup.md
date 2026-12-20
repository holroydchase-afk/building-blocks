# InputGroup

## What it is for
One text input with something attached at its start, its end or both: a "https://" prefix, a "USD" suffix, a search symbol, a "Paste" button. The parts share one bordered box, separated by thin lines, and one focus ring surrounds the box. It looks like `Field`. shadcn calls this `InputGroup`; gluestack builds it from `Input` with `InputSlot` and `InputIcon`.

```tsx
import { InputGroup } from '@holroyd/building-blocks/native';

<InputGroup
  label="Website"
  value={site}
  onChangeText={setSite}
  start={{ kind: 'text', text: 'https://' }}
  end={{ kind: 'button', label: 'Paste', onPress: paste }}
/>
```

## Props
Every `TextInput` prop, plus:
- `label`: the visible label above the box. It is also the input's accessible name.
- `value`, `onChangeText`: the text, as in `Field`.
- `start`, `end`: an addon, one of `{ kind: 'text', text }`, `{ kind: 'icon', name }` or `{ kind: 'button', label, onPress, icon? }`. `name` is an icon name or a full `{ sf, md }` icon.
- `error`: words under the box, announced as an alert; marks the input invalid.
- `testID`: the input's id (default `input-group`). The box is `<id>-box`, the addons `<id>-start` and `<id>-end`.

## Do and don't
**Do**
- Use a text addon for what a value is measured in or starts with, so people do not type it themselves.
- Give a button addon a short word ("Paste", "Max"); it is a real button with a 44 pt target.

**Don't**
- Don't put a long sentence in an addon; the input needs the room.
- Don't use an icon addon as the only way to do something; icons here are decoration.

## Accessibility
The input is the only element named by `label`. Text addons are added to the input's hint ("https://"), so they are read with the field. Icon addons are hidden from screen readers. A button addon is its own button with its label and a visible word. The input and every addon are at least `theme.minTarget` (44 pt) tall, and a button addon is that wide too. On the web the ring is drawn once, on the box, while the input has focus; a focused button addon shows its own ring instead. With an error the box keeps the danger border, and while the input has focus it also draws an outline just outside the box in the focus-ring colour (3:1 against the page), so a focused field with an error looks different from an unfocused one; the box does not change size. Layout uses only start and end sides, so it flips in right-to-left languages. The box grows with the phone's text size.

Standards:
- WCAG 2.2: 2.4.7 Focus Visible; 2.5.8 Target Size (Minimum); 3.3.1 Error Identification; 3.3.2 Labels or Instructions; 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Text fields
- Material 3: Text fields

Stories: `src/native/stories/InputGroup.stories.tsx` (Light, Dark).
