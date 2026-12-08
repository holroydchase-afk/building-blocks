# SensitiveField

## What it is for
A `Field` for text the keyboard must not learn: autocorrect, spellcheck and logging are off. Pick a `kind`: `password`, `code` or `private`. It helps meet the keyboard-cache and log goals of OWASP MASVS-STORAGE-2 and MASVS-PRIVACY-1; it is a declaration of intent, not a compliance claim.

```tsx
import { SensitiveField } from '@holroyd/building-blocks/native';
```

## Props
Every `Field` prop (label, error, value, onChangeText, any `TextInput` prop), plus:
- `kind`: `password` (masked, password autofill hints), `code` (one-time-code autofill hints) or `private` (not a credential: autofill off, not masked).

`autoCorrect` and `spellCheck` are always off; a caller cannot turn them back on. An unknown `kind` at run time is treated as `private`. For a sign-up form pass `autoComplete="new-password"` and `textContentType="newPassword"` with `kind="password"`.

## Do and don't
**Do**
- Give it a visible `label`; it is also the accessible name.
- Say what is wrong in `error` (words, not only the red edge).
- Keep password-manager and one-time-code autofill on for `password` and `code`.

**Don't**
- Don't log or echo the value; pass anything you log through `scrubForLog`.
- Don't use `private` for a password: it turns autofill off.

## Accessibility
Same as `Field`: label, error alert, invalid state, text that scales, at least 44 pt tall. The value is never placed in an accessibility label, hint or value.

## Privacy label
- Data type: text input.
- Stays on device: yes (the component makes no network call).
- Retained: none.

Stories: `src/native/stories/SensitiveField.stories.tsx` (Light, Dark, EasyView).
