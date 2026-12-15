# IconButton

## What it is for
A compact toolbar action: the icon over a short word, like a tab. It is never icon-only.

```tsx
import { IconButton } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): the accessible name. When it does not contain `text` (any case), the name is `text` instead (label in name), as with `Button`.
- `text` (required): the visible caption under the icon.
- `icon` (required): `{ sf, md }` symbol names.
- `onPress` (required): runs on press.
- `testID`: the button's test id.
- `disabled`: no press, nothing on press, reported to screen readers as disabled; muted words (never faded).
- `busy`: presses are ignored, a spinner replaces the icon, label and size stay; reported to screen readers as busy.

## Do and don't
**Do**
- Keep the caption to one or two words.
- Use it for common actions in a row (Add, Share, Close).

**Don't**
- Don't hide the caption to save space.
- Don't use it for the one main action of a screen; use `Button`.

## Accessibility
Role `button` with a label, and iOS's large content viewer shows the caption. Disabled and busy are in its accessibility state on iOS and Android; on the web a disabled or busy one carries `aria-disabled`, and a busy one also carries `aria-busy="true"` (no `aria-busy` otherwise). The spoken name always contains the caption: a label that leaves it out is replaced by the caption, and a blank caption never replaces the label. The target is at least `theme.minTarget` plus 12 pt tall and wide: 56 by 56 pt as standard, 60 by 60 pt in Easy view. The caption grows with the text size up to 1.5x so a row still fits.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 2.5.3 Label in Name; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons; Toolbars
- Material 3: Toolbars

Stories: `src/native/stories/IconButton.stories.tsx` (Light, Dark, EasyView).
