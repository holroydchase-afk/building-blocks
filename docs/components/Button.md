# Button

## What it is for
A labelled button for a deliberate action: the words are always visible, the accessible name is always set, and the target is at least 44 pt. With the Easy view preset (larger targets) it is 48 pt.

```tsx
import { Button } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): the accessible name.
- `text`: the visible words; defaults to `label`.
- `onPress` (required).
- `variant`: `primary` (default), `secondary`, `tinted`, `danger`, `quiet`.
- `icon`: `{ sf, md }` symbol names shown before the words, never instead of them.
- `disabled`: off and not pressable. `softDisabled`: looks off but still calls `onPress`, so the screen can say why.
- `busy`, `selected`, `ink`, `role` (`button` or `link`), `style`, `testID`.

## Do and don't
**Do**
- In dark, `danger` is a solid red no lighter than `primary` (black words at 4.5:1, and the red itself 4.5:1 on the page), so it never reads as the softer action.
- Use `primary` and `danger` for the few big, deliberate actions on a screen.
- Use `softDisabled` when a tap should explain what is missing.
- Give a link-like button `role="link"`.

**Don't**
- Don't make an icon-only button; use `IconButton` (icon over a word) or add `text`.
- Don't shrink the target below 44 pt with `style`.
- Don't put several `primary` buttons on one screen.

## Accessibility
Role `button` (or `link`) and a required label. On iOS and Android the state (`disabled`, `selected`, `busy`) is in its accessibility state. On the web a disabled or busy button carries `aria-disabled`, a busy one also carries `aria-busy="true"` (no `aria-busy` otherwise), and a button (not a link) given `selected` carries `aria-pressed` with that value, so it reads as a toggle button; one given no `selected` is a plain button. A `softDisabled` button carries `aria-disabled="true"` on the web while it stays in the tab order and still takes a click or Enter, so the screen can say why it is off; it never gets the native `disabled` attribute (a hard `disabled` or busy button does, and leaves the tab order). The minimum target is 44 by 44 pt in every variant (48 with Easy view on). A waiting button keeps readable, high-contrast words.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: Buttons

Stories: `src/native/stories/Button.stories.tsx` (Light, Dark, EasyView).
