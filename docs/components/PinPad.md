# PinPad

## What it is for
An on-screen keypad for a short secret (a PIN) on a shared or low-end phone. It has no text input, so there is no system keyboard, no paste and no autofill. For a code typed or pasted from a message use `OtpInput`.

```tsx
import { PinPad } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): names the pad for a screen reader ("PIN, 2 of 4 digits typed"). It is not drawn.
- `value` and `onChange` (required): controlled. `value` is digits only; anything else is dropped and the rest is cut to `length`.
- `length`: how many digits. Default 4.
- `onComplete`: called once, on the press that fills the pad. It never fires on render, so a parent that re-renders with a full value does not submit twice.
- `error`: words drawn under the dots and announced. The dots take a thick danger edge. The keys stay pressable.
- `disabled`: every key takes the disabled look and presses do nothing.
- `secure`: dots stay blank (default). Pass `false` to draw each typed digit inside its dot, only for codes that are not secret.
- `deleteLabel`: the word and spoken name of the Delete key. Default "Delete".
- `testID`.

## Do and don't
**Do**
- Own the value in the parent and clear it yourself after a wrong PIN.
- Pass `error` words as well as clearing, so the reason is read out.

**Don't**
- Don't use it for long codes or anything that needs paste; use `OtpInput`.
- Don't log or store the value outside the secure storage you already use.
- Throttle or lock after repeated wrong tries in your own code; the pad does not count attempts.

## Accessibility
The dots row is one element named "`label`, n of N digits typed" in a polite live region, so each press is announced. With `secure` on, no digit appears in any spoken string or in the drawn dots. Every dot is the same round 24 pt shape: a typed digit fills it solid and an empty one is a hollow outline, so the count does not rest on colour. Each key is a button named by its digit; Delete is named by `deleteLabel`, which is also drawn. Keys draw 56 pt, never under the theme's minimum target, and fit three across in 320 pt. Text scales with the phone's text size. On the web, 0 to 9 type a digit, Backspace deletes and the arrow keys move between keys. Pressed, disabled and focus looks follow the shared state rules.

Standards:
- WCAG 2.2: 1.4.1 Use of Color; 2.1.1 Keyboard; 2.5.8 Target Size (Minimum); 3.3.1 Error Identification; 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Entering data

Stories: `src/native/stories/PinPad.stories.tsx` (Light, Dark).
