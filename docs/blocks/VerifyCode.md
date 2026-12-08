# VerifyCode

## What it is for
A one-time code entry with boxes, paste and autofill, a Verify button and a Resend button that waits before it can be used again; it sends nothing itself.

```tsx
import { VerifyCode } from '@holroyd/building-blocks/blocks';
<VerifyCode onSubmit={(code) => check(code)} onResend={sendAgain} error={wrong ? 'That code is not right' : undefined} />
```

## Props
- `onSubmit(code)` (required): called when the last digit is entered, and when Verify is pressed with a full code.
- `onResend()` (required): called when Resend is pressed after the cooldown; the cooldown then starts again.
- `length` (default 6), `onChange(code)` (so the app can clear its error on an edit).
- `resendSeconds` (default 30). Zero, negative or not a number means no wait. The label shows whole seconds, rounded up.
- `now`: the clock in milliseconds (default `Date.now`); pass a fixed one in tests.
- `error`: words under the boxes, announced; the boxes take the danger edge.
- `busy`: Verify, Resend and the boxes are off.
- `labels`: `code`, `verify`, `resend`, `resendIn(seconds)`, `cooldownStarted(seconds)`, `cooldownEnded`.
- `testID`.

## Accessibility
One real input (paste and autofill work: `autoComplete="one-time-code"`, `textContentType="oneTimeCode"`) drawn as boxes; a screen reader sees one field named "Code, 6 digits". The countdown text is not a live region. Exactly two polite announcements are made per cooldown, one when it starts ("You can ask for a new code in 30 seconds") and one when it ends ("You can ask for a new code now"), never one per second. Digits only; letters are dropped. Targets are at least `theme.minTarget`.

Stories: `src/blocks/stories/VerifyCode.stories.tsx` (Light, Dark, Error, Busy).
