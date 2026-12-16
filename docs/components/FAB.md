# FAB

## What it is for
The one main action of a screen, floating at the bottom edge ("Add item"). gluestack calls it `Fab`.

```tsx
import { FAB } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): what the button does. It is the spoken name and the visible word.
- `icon` (required): an `Icon` (`{ sf, md }`), drawn decoratively.
- `onPress` (required).
- `extended`: `true` (default) shows icon and word; `false` shows the icon alone with the word as a caption under it.
- `position`: `end` (default) or `center`.
- `testID`: the button; the layer is `${testID}-layer`.
- `disabled`: no press, nothing on press, reported to screen readers as disabled; muted words (never faded), on the disabled fill.
- `busy`: presses are ignored, a spinner replaces the icon, label and size stay; reported to screen readers as busy.

## Do and don't
**Do**
- Use one per screen, for the action people come to the screen for.
- Render it under a `SafeAreaProvider` (like `Toast` and `Screen`); it reads the bottom safe area.
- Mount it inside the screen so it floats above the tab bar space (`TabBarSpaceContext`) and the safe area.

**Don't**
- Don't use it for several actions; use a menu or buttons.
- Don't rely on the icon alone; there is always a word.

## Accessibility
Role `button`, name = `label`, at least `theme.minTarget` (44 pt) tall and wide. Disabled and busy are in its accessibility state on iOS and Android; on the web a disabled or busy one carries `aria-disabled`, and a busy one also carries `aria-busy="true"` (no `aria-busy` otherwise). The word on the accent fill is 4.5:1 in every theme and mode. It sits above `useTabBarSpace()` plus a gap and the bottom safe area. Drawn inside a `Screen` with `fabSpace`, it tells that Screen its laid-out height, and the Screen keeps exactly that room clear at the bottom of its content (see Screen); elsewhere it reports nothing. While any text field is focused it renders nothing (the same signal the tab bar uses) and returns about a quarter of a second after the field blurs, so it never covers the keyboard or the field. Pressed feedback is an opacity change; on the web it shows a focus ring.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 2.4.7 Focus Visible; 2.5.3 Label in Name; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: FAB; Extended FAB

Stories: `src/native/stories/FAB.stories.tsx` (Light, Dark, and a collapsed one).
