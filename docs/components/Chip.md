# Chip

## What it is for
A quiet pill with an icon and words that asks for one small choice ("Pick a day"). Once the choice is made (`set`), it shows the value in a stronger style.

```tsx
import { Chip } from '@holroyd/building-blocks/native';
```

## Props
- `icon` (required): an `Icon` (`{ sf, md }`).
- `label` (required): the words, also the spoken name. Up to two lines, then clipped with an ellipsis; in Easy view there is no line limit.
- `set` (required): true once a value is chosen.
- `onPress` (required).
- `disabled`: no press, and no dimming while pressed. Reported to screen readers as disabled.
- `testID`.

## Do and don't
**Do**
- Start with a verb or the thing being asked for, and show the value once set.

**Don't**
- Don't use it as a status badge; it is always tappable.
- Don't rely on the stronger style alone to mean chosen; screen readers hear it as selected. The stronger weight is the visual cue for set; `selected` is the spoken one.

## Accessibility
A button named by its label, with `selected` reported from `set`; on the web that state is `aria-pressed` (true or false), because react-native-web does not pass the phone's selected state to the page. At least 44 pt tall and wide (48 in Easy view), with no fixed height, so large text grows the pill. Text scales and stays 17 or more in Easy view. The fill is the quiet accent tint, never the solid accent, and the words read at 4.5:1 in every theme and high contrast.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 1.4.4 Resize Text; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: Chips

Stories: `src/native/stories/Chip.stories.tsx` (Light, Dark, EasyView).
