# SPEC-SYSTEM-ACCESSIBILITY: follow the phone's accessibility settings

Why: Apple and WCAG ask apps to respond to the phone's settings (docs/design/ACCESSIBILITY-MAP.md). Today `ThemeProvider` takes `reduceMotion` and `highContrast` as props that default to false, so an app that forgets them ignores the phone. Chase (Dec 2): build on the standard accessibility path; Easy view is not part of this.

## Design
1. `src/native/systemAccessibility.ts` (pure of React except the hook): `createSystemAccessibility(info = AccessibilityInfo)` returns a store `{ get(), subscribe(fn), refresh() }`. The snapshot is `{ reduceMotion, boldText, increaseContrast, reduceTransparency, grayscale, invertColors, screenReader }`, all false until the phone answers. `increaseContrast` is the iOS "darker system colors" setting or the Android high text contrast setting. Every call is optional-chained and wrapped, because react-native-web has only some of them. It listens to the change events and updates the snapshot; subscribers are called only when a value changed. `useSystemAccessibility(store?)` reads it with `useSyncExternalStore`. `fontScale` comes from `PixelRatio.getFontScale()` at read time.
2. `ThemeOptions` gains `boldText`, `reduceTransparency`, `screenReader`, `fontScale` (all optional, pure inputs to `buildTheme`; the theme exposes them). `buildTheme` stays pure.
3. `ThemeProvider` gains `followSystem` (default true) and `system` (a store, for tests and apps). With `followSystem`, a prop left undefined takes the phone's value: `reduceMotion`, `highContrast` (from `increaseContrast`), and the new fields. An explicit prop wins.
4. Bold Text moves every text weight one step heavier: system font 400 to 600, 500 to 600, 600 to 700; with bundled fonts, regular and medium use the semibold face and semibold stays.
5. Reduce Transparency makes the scrim colour more opaque (alpha 0.45 to 0.75).
6. No component changes. No new dependency (`AccessibilityInfo` and `PixelRatio` are React Native).

## Out of scope
Fades instead of translations, the toast timing rule, the label scale cap and the conformance scan: separate specs.

```spec
verdict: ready
bet: an app that forgets to pass accessibility props still follows the phone; proved by tests that fake the phone's answers
step: M1.1 | store, hook, buildTheme fields, ThemeProvider wiring, docs | SA-1..SA-12 green 3x with the full suite | 1 session
criterion: SA-1 | auto | Given a store before the phone answers, then every flag is false and fontScale is 1
criterion: SA-2 | auto | Given isReduceMotionEnabled resolves true, when the store settles, then get().reduceMotion is true and one subscriber call (1) happened
criterion: SA-3 | auto | Given a reduceMotionChanged event with false after true, then the snapshot is false again and subscribers are called 2 times in total
criterion: SA-4 | auto | Given isDarkerSystemColorsEnabled true or isHighTextContrastEnabled true, then increaseContrast is true; given both false, then increaseContrast is false (0 of 2 set)
criterion: SA-5 | auto | Given an info object with only isReduceMotionEnabled, or whose promises reject, then the store does not throw and the other 6 flags stay false
criterion: SA-6 | auto | Given unsubscribe, then every listener added is removed (count 0 left)
criterion: SA-7 | auto | Given a store with reduceMotion true, when ThemeProvider has no reduceMotion prop, then theme.reduceMotion is true and motion('base').duration is 0
criterion: SA-8 | auto | Given a store with increaseContrast true, when ThemeProvider has no highContrast prop, then theme.c equals paletteFor(os, dark, theme, true), 1 palette
criterion: SA-9 | auto | Given explicit reduceMotion false or highContrast false with a store saying true, then the theme uses false (the prop, not the 'true' from the store)
criterion: SA-10 | auto | Given followSystem false, then the store is ignored and reduceMotion is false (0 reads of the store)
criterion: SA-11 | auto | Given boldText true, then font('regular').fontWeight is '600' and font('semibold').fontWeight is '700'; with fonts, regular uses the semibold face; given false, then '400'
criterion: SA-12 | auto | Given reduceTransparency true, then theme.c.scrim alpha is 0.75, else 0.45; theme exposes screenReader and fontScale (1 by default)
risk: the new default makes existing tests render asynchronously and warn about act | SA-1
risk: react-native-web lacks most AccessibilityInfo calls | SA-5
risk: golden token files change | SA-8
cut: fades instead of translations | separate spec
cut: Easy view changes | not part of the standard path
decision: Should the theme follow the phone by default? | yes, with followSystem false as the opt-out
handoff: qa-tdd | failing tests for SA-1..SA-12 in src/native/__tests__/systemAccessibility.test.ts | red for the right reason
```
