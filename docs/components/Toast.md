# Toast

## What it is for
A short message that appears over the screen above the tab bar, such as "Saved" or "Item removed", with an optional action. One shows at a time; the rest wait in order. gluestack calls it `Toast`; Material calls it a snackbar.

```tsx
import { ToastProvider, useToast } from '@holroyd/building-blocks/native';
```
Put `ToastProvider` once near the app root. To sit above a tab bar, put it inside the `TabBarSpaceContext` provider.

## API
- `ToastProvider`: `closeLabel` (default "Close").
- `useToast()`: returns `show({ text, tone?, action?: { label, onPress }, durationMs? })`, which returns an id, and `dismiss(id)`.
- `tone`: `info` (default), `good`, or `danger` (announced at once).
- `durationMs`: default 5000; `0` stays until dismissed. With a screen reader on, a toast never times out (even with a short `durationMs`). Otherwise an explicit `durationMs` wins; without one, a toast with an `action` or a `danger` tone stays until dismissed and a plain one lasts 5 s. Hover or focus (web) pauses the timer.
- Calling `useToast` outside a `ToastProvider` throws.

## Do and don't
**Do**
- Keep the message to one short sentence.
- Keep the real state in the screen too; a toast goes away.

- A toast with an action (and no `durationMs`) stays until dismissed, so a person who needs longer to reach it can still use it.

**Don't**
- Don't put the only way to do something in a toast action.
- Don't show a toast for every small thing.

## Accessibility
The words sit in a live region (polite; assertive for `danger`) read once on Android and the web; on iPhone, where VoiceOver ignores live regions, the words are also announced when the toast shows. The buttons are outside the live region. Close is always there and so is the action when given, each a labelled button with a visible word and a target of at least 44 pt. Ink on the toast fill is 4.5:1 in every theme and mode. Unmounting the provider clears every timer. With a screen reader on, a toast never times out, and hover or focus on the web pauses it.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 2.2.1 Timing Adjustable; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Material 3: Snackbar

Stories: `src/native/stories/Toast.stories.tsx` (Light, Dark).
