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
- `fabSpace`: the screen shows a `FAB`; on the web, keep the FAB's room clear at the bottom (default false; no effect on iOS and Android).
- `testID`.

## Do and don't
**Do**
- Put a form's Save button in `footer`.
- Wrap a floating tab bar's height with `TabBarSpaceContext` so content clears it.

**Don't**
- Don't nest scrolling screens.
- Don't put more than one main action in the footer.

## Accessibility
It keeps content inside the safe area (top and sides), keeps taps working while the keyboard is up (`keyboardShouldPersistTaps="handled"`), and on iOS insets the scrolling content for the keyboard (`automaticallyAdjustKeyboardInsets`). The footer sits outside the scrolling content, so the main action is on screen without scrolling. Under a floating tab bar, the footer sits above the bar; with no footer, the end of the content is padded by the bar's height so the last item can scroll clear of it. The bar still floats over the bottom of the screen, so a control there can sit behind it until scrolled up. With `fabSpace` on the web, the scroll area keeps the FAB's room clear: the scroll container gets `scroll-padding-bottom` and the content the same bottom padding, both the FAB's height at the current text size (at least the minimum target) plus its caption line, its bottom gap and any tab bar, so a control that gets focus scrolls above the FAB rather than under it, and the last row can scroll clear of it. When the `FAB` is drawn inside the `Screen`, the room is the FAB's measured height (its layer's laid-out height, so a word that wraps to two lines is covered); before the FAB's first layout, after it is gone, and when the FAB is drawn outside the `Screen`, the room is the estimate above. Without `fabSpace`, and on iOS and Android, nothing changes, so a FAB there can still cover a focused control.

Standards:
- WCAG 2.2: 1.4.10 Reflow; 2.4.11 Focus Not Obscured (Minimum)
- Apple HIG: Layout

Stories: `src/native/stories/Screen.stories.tsx` (Light, Dark, EasyView).
