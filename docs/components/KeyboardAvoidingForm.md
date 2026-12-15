# KeyboardAvoidingForm

## What it is for
A form container that stays out of the keyboard's way: the fields scroll, the focused field is brought into view, and a footer (the submit button) stays above the keyboard. gluestack calls this `KeyboardAvoidingView`.

```tsx
import { KeyboardAvoidingForm } from '@holroyd/building-blocks/native';
```

## Props
- `children`: the fields.
- `footer`: fixed under the fields and above the keyboard.
- `scroll`: scroll the children (default true). Off: a plain view.
- `testID`: on the root; the footer's wrapper gets `${testID}-footer`.

Behavior: padding on iPhone, height on Android and the web. With `scroll` on, when the keyboard shows, the focused text input is measured and the scroll moves so it is in view (animated unless Reduce Motion is on). It works with `useTyping`: a `Field` inside still tells the tab bar to step aside.

## Do and don't
**Do**
- Put the one main action in `footer`.
- Use it for screens with several fields; `Screen` already handles a single scrolling page.

**Don't**
- Don't nest it inside another scroll view.
- Don't give the children a fixed height; they must grow with the phone's text size.

## Accessibility
Adds no roles. Focus order stays the order of the children, with the footer last. At 200 percent text the contents scroll and the footer stays on screen, unless `scroll` is false. When the keyboard shows, the focused field is scrolled into view, without animation when Reduce Motion is on, unless `scroll` is false: then the contents do not scroll and the focused field is not moved into view.

Standards:
- WCAG 2.2: 1.4.4 Resize Text; 2.3.3 Animation from Interactions; 2.4.3 Focus Order; 2.4.11 Focus Not Obscured (Minimum)
- Apple HIG: Virtual keyboards; Entering data

Stories: `src/native/stories/KeyboardAvoidingForm.stories.tsx` (Light, Dark).
