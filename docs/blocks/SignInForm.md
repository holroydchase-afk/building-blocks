# SignInForm

## What it is for
An email and password form with the checks, autofill hints and words a sign-in screen needs; it owns no sign-in, it hands the trimmed email and the password to `onSubmit`.

```tsx
import { SignInForm } from '@holroyd/building-blocks/blocks';
<SignInForm
  onSubmit={({ email, password }) => signIn(email, password)}
  busy={signingIn}
  error={failed ? 'Wrong email or password' : undefined}
  onForgotPassword={openReset}
  onCreateAccount={openSignUp}
/>
```

## Props
- `onSubmit({ email, password })` (required): called only when both are filled in and the email looks valid (something, a dot, something, no spaces). The email is trimmed; the password is passed exactly as typed.
- `busy`: the button shows a spinner and says busy, the fields cannot be edited, and a press does nothing.
- `error`: a message from the app, shown in a banner above the button and announced once per new text (the same text again says nothing).
- `initialEmail`.
- `onForgotPassword`: shows a "Forgot password?" link. `onCreateAccount`: shows a secondary "Create account" button. With neither there are no extra tappables.
- `labels`: `email`, `password`, `submit`, `forgot`, `create`, `showPassword` and `hidePassword` (the toggle's words, default "Show" and "Hide"; the spoken name adds the password label), `emailRequired`, `emailInvalid`, `passwordRequired`.
- `testID`.

## Accessibility
Each field is named by its visible label; the email field has `keyboardType="email-address"`, no auto-capitalisation or correction, `textContentType` and `autoComplete` `username`; the password field has `current-password` and is hidden until "Show" is pressed. A failed check puts words under the field (not colour alone), marks it invalid and moves focus to the first field with a problem. On the web, Enter submits; on a phone the email field's return key is "next" and the password's is "go". Every tappable is at least `theme.minTarget`; nothing is clipped at large text.

## Do and don't
**Do**
- Keep the first call to your sign-in in the app and turn `busy` on while it runs.

**Don't**
- Don't pass a server message that names which of the two was wrong; "Wrong email or password" is enough.

Stories: `src/blocks/stories/SignInForm.stories.tsx` (Light, Dark, Error, Busy) and `SignInScreen.stories.tsx` (a whole screen from `Screen`, `Txt` and the block).
