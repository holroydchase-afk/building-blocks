# Switch

## What it is for
A standalone on/off control for toolbars, cards and custom rows. For a whole-row setting with a title and detail line, use `Choice` with `kind="switch"`, which stays as it is. gluestack calls it Switch.

```tsx
import { Switch } from '@holroyd/building-blocks/native';
<Switch label="Reminders" value={on} onValueChange={setOn} />
```

## Props
- `label` (required): what it controls; visible and the accessible name.
- `value` (required): on (true) or off (false).
- `onValueChange` (required): called with the new value when it is toggled.
- `disabled`: cannot be changed; the label and word turn muted (still 4.5:1, never faded) and the platform's control looks off.
- `busy`: working on it. Says busy to screen readers on iOS and Android, ignores presses (two quick taps change nothing) and keeps the label; a spinner replaces the control in a box the same size, so nothing shifts. Not a loading look for the label.
- `showWord` (default true): shows "On" or "Off" beside the control.
- `testID`.

## Do and don't
**Do**
- Word the label as the thing being controlled ("Reminders"), not the action.
- Keep the On/Off word, so state is never only a color or a thumb position.

**Don't**
- Don't use it for a choice that needs a Save button; use a checkbox or a form.
- Don't hide the label.

## Accessibility
On iOS and Android it is role `switch`, named by its label, with its `checked` state. Pressing the label, the word or the control toggles once. The whole row is at least `theme.minTarget` tall. Off and on tracks are 3:1 against the page in every theme and mode, and the thumb is 3:1 against both tracks (in dark it is the ink colour, so it also shows against the page). On the web it is also role `switch` with `aria-checked`, and the whole row is one Tab stop: the track and thumb are drawn with plain views in the same colours, not the browser's checkbox. Space toggles it once, the page does not scroll, and holding the key down does not toggle it again; Enter toggles it through the same press as a click. A busy switch carries `aria-busy="true"` and ignores both keys, and a disabled one is not in the tab order. A focused switch shows a 2 pt ring around the whole row in the theme's focus-ring colour, 3:1 against the page.

Standards:
- WCAG 2.2: 1.4.11 Non-text Contrast; 2.1.1 Keyboard; 2.4.7 Focus Visible; 2.5.3 Label in Name; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Toggles
- Material 3: Switch

Stories: `src/native/stories/Switch.stories.tsx` (Light, Dark).
