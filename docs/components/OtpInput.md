# OtpInput

## What it is for
Entering a one-time code (a text message or email sign-in code). One real text input, drawn as one box per digit, so paste, autofill from the phone keyboard and the screen reader all work on a single field. gluestack has no direct match (its closest is `PinInput`).

```tsx
import { OtpInput } from '@holroyd/building-blocks/native';
```

## Props
- `label`: visible above the boxes and the field's accessible name. Required.
- `length`: digits, default 6.
- `value`, `onChange`: controlled, digits only.
- `onComplete(code)`: called once when the code reaches `length`; again after an edit that leaves full length and a refill.
- `error`: words under the boxes (announced); every box takes the danger edge. The error words are also the input's `accessibilityHint`, `aria-invalid` is true, and on the web `aria-describedby` points at the alert's id; an empty error gives none of that.
- `disabled`: the input cannot be edited and reads as disabled; the boxes sit on the disabled fill with muted digits.
- `autoComplete`: the autofill hint (default `sms-otp` on iPhone and Android, `one-time-code` on the web).
- `digitsText`: what a screen reader adds after the label, default "6 digits" (set it for another language).
- `testID`: the input; its boxes are `<testID>-box-<n>`.

## Behavior
- Only digits are kept. A pasted code with spaces or dashes ("123 456") becomes the digits, and a longer paste is cut to `length`.
- The keyboard is the number pad, with the one-time-code autofill hints for iPhone, Android and the web.
- The box for the next digit has a 2 pt accent edge while the field has focus.

## Do and don't
**Do**
- Call your check from `onComplete` and show a wrong code with `error`.
- Keep the label a plain word ("Sign-in code").

**Don't**
- Don't make each box its own input: autofill and paste then break.
- Don't hide the label.

## Accessibility
A screen reader finds one field named "Sign-in code, 6 digits". The boxes are decoration and hidden from it, so digits are not announced per box. Boxes are at least `theme.minTarget` tall, shrink to share the row (no sideways scroll at 320 pt), and the whole row is the touch area. Box edges are 3:1 and digits 4.5:1 in every theme and mode. The error is Field's alert. Paste lands in the one field on every platform, so a code never has to be retyped from memory. On iPhone and Android the keyboard's one-time-code autofill lands there too. On the web the default hint is the HTML `one-time-code` token, so a browser that offers code autofill can fill it; a hint you pass yourself is kept as given.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 1.4.11 Non-text Contrast; 3.3.1 Error Identification; 3.3.2 Labels or Instructions; 3.3.8 Accessible Authentication (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Text fields
- Material 3: Text fields

Stories: `src/native/stories/OtpInput.stories.tsx` (Light, Dark).
