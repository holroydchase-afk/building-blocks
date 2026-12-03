# ThemeProvider

## What it is for
Sets the theme for everything inside it, and follows the phone's accessibility settings so an app that forgets to pass them still respects them.

```tsx
import { ThemeProvider } from '@holroyd/building-blocks/native';
<ThemeProvider theme="paper">{children}</ThemeProvider>
<ThemeProvider followSystem={false} reduceMotion>{children}</ThemeProvider> // ignore the phone
```

## Props
- `theme`, `dark`, `preset`, `os`, `fonts`: as in `ThemeOptions`.
- `highContrast`, `reduceMotion`, `boldText`, `reduceTransparency`, `screenReader`, `fontScale`: when left unset they take the phone's value (`highContrast` from Increase Contrast / high text contrast). A prop you pass always wins.
- `followSystem` (default `true`): `false` ignores the phone entirely; unset settings are then false (`fontScale` 1).
- `system`: a store from `createSystemAccessibility(info)`, for tests and apps. Defaults to a shared store over React Native's `AccessibilityInfo`, created on first use.

## What changes
- Bold Text: every weight one step heavier (400 and 500 become 600, 600 becomes 700; with bundled fonts, regular and medium use the semibold face).
- Reduce Transparency: the scrim alpha goes from 0.45 to 0.75.
- Reduce Motion: `theme.motion(kind).duration` is 0.
- `theme.screenReader` and `theme.fontScale` are exposed for components.

`useSystemAccessibility(store?)` returns the live snapshot (`reduceMotion`, `boldText`, `increaseContrast`, `reduceTransparency`, `grayscale`, `invertColors`, `screenReader`, `fontScale`). Listeners are attached only while something is subscribed; calls missing on a platform (react-native-web) are skipped and leave the flag false. No network, no new dependency.

## Accessibility
Does what the phone asks. Easy view is separate (`preset`).
