# Screen

## What it is for
A whole screen on the theme's page color, inside the safe area, scrolling by default, with an optional footer fixed under the words.

```tsx
import { Screen } from '@holroyd/building-blocks/native';
```

## Props
- `children`.
- `scroll`: scrolls (default true). Pass false for a screen that fills the space.
- `footer`: the screen's one main action, fixed above any tab bar so it never needs scrolling to reach.
- `fabSpace`: the screen shows a `FAB`; keep the FAB's room clear at the bottom of the content on every platform, plus scroll padding on the web (default false).
- `testID`.

## Do and don't
**Do**
- Put a form's Save button in `footer`.
- Wrap a floating tab bar's height with `TabBarSpaceContext` so content clears it.

**Don't**
- Don't nest scrolling screens.
- Don't put more than one main action in the footer.

## Accessibility
It keeps content inside the safe area (top and sides), keeps taps working while the keyboard is up (`keyboardShouldPersistTaps="handled"`), and on iOS insets the scrolling content for the keyboard (`automaticallyAdjustKeyboardInsets`). The footer sits outside the scrolling content, so the main action is on screen without scrolling. Under a floating tab bar, the footer sits above the bar; with no footer, the end of the content is padded by the bar's height so the last item can scroll clear of it. The bar still floats over the bottom of the screen, so a control there can sit behind it until scrolled up. With `fabSpace`, the content (scrolling or not) ends with bottom padding of the FAB's room: the FAB's height at the current text size (at least the minimum target) plus its caption line, its bottom gap, any tab bar and the bottom safe area (read from `SafeAreaProvider`; 0 without one), so the last row can scroll clear of the FAB on iOS, Android and the web. On the web the scroll container also gets `scroll-padding-bottom` of the same room, so a control that gets keyboard focus scrolls above the FAB rather than under it, for every row, not only the last. React Native has no scroll padding, so on iOS and Android a control in the middle of the list that gets the screen reader's or a switch user's focus is not scrolled clear by the screen; only the end of the content is. When the `FAB` is drawn inside the `Screen`, the room is the FAB's measured height (its layer's laid-out height, so a word that wraps to two lines is covered); before the FAB's first layout, after it is gone, and when the FAB is drawn outside the `Screen`, the room is the estimate above. Without `fabSpace` nothing changes, so a FAB can still cover a focused control.

Standards:
- WCAG 2.2: 1.4.10 Reflow; 2.4.11 Focus Not Obscured (Minimum)
- Apple HIG: Layout

Stories: `src/native/stories/Screen.stories.tsx` (Light, Dark, EasyView).
