# PasswordField

## What it is for
A `Field` for a password: the text is hidden, and a Show or Hide button with its word sits at the end of the box. gluestack calls this an `Input` with a `type="password"` toggle.

```tsx
import { PasswordField } from '@holroyd/building-blocks/native';
```

## Props
Every `Field` prop (label, error, value, onChangeText, underline, any `TextInput` prop), plus:
- `showLabel`: the toggle's word while the text is hidden (default "Show").
- `hideLabel`: the toggle's word while the text is shown (default "Hide").
- `disabled`: as on Field; the Show or Hide button is disabled too.

Defaults the app can override: `autoComplete="password"`, `textContentType="password"`, `autoCapitalize="none"`, `autoCorrect={false}`. For a sign-up form pass `autoComplete="new-password"` and `textContentType="newPassword"`.

## Do and don't
**Do**
- Give it a visible `label`; it is also the accessible name.
- Say what is wrong in `error` (words, not only the red edge).

**Don't**
- Don't turn autofill off: people with a password manager need it.
- Don't log or echo the value anywhere.

## Accessibility
The toggle is a button named "Show Password" or "Hide Password" (its word plus the label) with the same word drawn on it, at least 44 pt. The box keeps `Field`'s label, error alert and invalid state. While masked the platform never speaks the typed characters, and the value is in no accessibility label.

Stories: `src/native/stories/PasswordField.stories.tsx` (Light, Dark).
