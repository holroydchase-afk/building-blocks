# Stepper

## What it is for
Shows where a person is in a short sequence: a marker per step with its name under it. Finished steps can be tapped to go back. gluestack has no stepper; this follows the common multi-step form pattern.

```tsx
import { Stepper } from '@holroyd/building-blocks/native';
```

## Props
- `steps` (required): the names, in order.
- `current` (required): the 0-based index of the current step (out of range counts as the first or last).
- `onStepPress`: makes finished steps buttons; called with the step's index. Current and upcoming steps are never pressable.
- `testID`: the root; steps get `${testID}-step-n` and markers `${testID}-mark-n`.

States are told apart by shape and word, not color: a finished step shows a check, the current step is filled with a heavy ring and its number, an upcoming step is an empty ring with its number. On a narrow screen (under 80 pt per step) only the current name is drawn; the others stay in the spoken label.

## Do and don't
**Do**
- Keep names to a word or two.
- Use up to about five steps.

**Don't**
- Don't use it for a long list; use `Tabs` or a list.
- Don't let a person jump ahead: upcoming steps are not buttons.

## Accessibility
The root is a list. Each step is named "Step 2 of 4, Profile, current" (or "complete" or "upcoming"), and without `onStepPress` each step is a list item. With `onStepPress`, finished steps are buttons with the same name and a hit area of at least 44 pt. On the web each of those buttons sits inside a list item, so the list holds only list items; on iOS and Android the button takes the list item's place. Marks are 3:1 against the page in every theme and mode. Names scale with the phone's text size.

Standards:
- WCAG 2.2: 1.4.4 Resize Text; 1.4.11 Non-text Contrast; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Page controls

Stories: `src/native/stories/Stepper.stories.tsx` (Light, Dark).
