# StatusAction

## What it is for
The one big round primary action of a screen whose label and tone say the current state: "Start the day" in a good colour, "Stop the day" in a calm dark one. For a normal rectangle button use `Button`; for a small floating action use `FAB`.

```tsx
import { StatusAction } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): drawn on the button and spoken. Start and stop differ by their words and icon, never by colour alone.
- `tone` (required): `start` (the good colour), `stop` (a calm dark, never red, because stopping is a normal thing to do) or `neutral` (the accent).
- `onPress` (required).
- `icon`: decoration drawn above the label. It is hidden from screen readers, so the name is only the label.
- `busy`: an indicator replaces the icon and presses are ignored. The label and size stay. The parent owns it; set it back to false when the work is done.
- `disabled`: the disabled fill and ink, no press. If both are set, `disabled` wins.
- `testID`.

## Do and don't
**Do**
- Change the label when the state changes ("Start the day" to "Stop the day"), and pair it with a different icon.
- Put one on a screen, as its main action.

**Don't**
- Don't make stop red; red says something went wrong.
- Don't use it for secondary actions.

## Accessibility
A button named by its label, with disabled and busy state (on the web a busy button carries `aria-busy="true"`). The button draws at least 160 pt and grows when text is larger; a long label wraps inside it. Ink on the fill is 4.5:1 for every tone in every theme and mode. Pressed dims it; nothing scales or moves. On the web Enter and Space press it and a focused button shows a 2 wide ring offset 2.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 2.1.1 Keyboard; 2.4.7 Focus Visible; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: Buttons

Stories: `src/native/stories/StatusAction.stories.tsx` (Light, Dark).
