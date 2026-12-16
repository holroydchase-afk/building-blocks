# Spinner

## What it is for
The bare busy indicator. `Loading` (a spinner with words) stays; use Spinner inside a button, a row or a card where the words are already on screen.

```tsx
import { Spinner } from '@holroyd/building-blocks/native';
<Spinner label="Loading messages" showLabel />
```

What gluestack calls it: Spinner.

## Props
- `label` (required): what is busy. The accessible name; drawn only with `showLabel` or when Reduce Motion is on.
- `size` (default `'md'`): `'sm'`, `'md'` or `'lg'`.
- `inline`: sits in a line beside words instead of centered.
- `showLabel`, `testID`.

## Do and don't
**Do**
- Follow it with a result or an error.

**Don't**
- Don't make it the only loading signal for something long; add words.
- Don't make it pressable.

## Accessibility
Role `progressbar`, name = label, busy state (on the web `aria-busy`, since react-native-web does not pass the phone's busy state to the page), polite live region. The label is announced once when the spinner appears, not again when it redraws. On iPhone that is an explicit announcement; on Android the polite live region carries it; on the web the label is written into one shared, visually hidden status region (role status, polite) a moment after that region exists, so a browser screen reader reads it. With Reduce Motion the label is drawn as text, so the ring is never the only signal. Accent ring is 3:1 on the page. It has no hit area and is not focusable.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 1.4.11 Non-text Contrast; 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Progress indicators
- Material 3: Progress indicators

Stories: `src/native/stories/Spinner.stories.tsx` (Light, Dark).
