# Extra tokens for component authors

Source: `src/native/tokensExtra.ts` (pure data, no React). Import from `@holroyd/building-blocks/native`. The base tokens
(`Colors`, `SPACE`, `RADIUS`, `MATERIAL_ROLES`) are unchanged; everything below is additive.

## Reading them
- `theme.minTarget`: 44 (`BASE_TARGET`). New components size controls from this, never a literal. `MIN_TARGET` (48) is unchanged for the existing kit.
- `theme.extras`: the extra colours for the current theme, mode and contrast setting (`paletteExtrasFor(os, dark, theme, high)`).
- `theme.motion(kind)`: `{ duration, easing }`; duration is 0 when Reduce Motion is on.
- `theme.elevation(level)`: `{ boxShadow, elevation? }` or `null`.

## Constants
- `MOTION.duration`: instant 0, fast 120, base 200, slow 320 ms. `MOTION.easing`: standard, decelerate, accelerate (cubic-bezier numbers).
- `STATE`: pressedOpacity 0.7 (the kit applies it through `pressedStyle(os, pressed, { disabled, busy })`: iPhone and web dim while pressed, Android shows only its ripple, nothing shows while disabled or busy), disabledOpacity 0.4, hoverLayer 0.08, focusLayer 0.1, pressedLayer 0.1.
- `FOCUS`: ring width 2, offset 2. Colour is `extras.focusRing` (`focusRingOnAccent` on an accent fill). On the web every pressable draws it with the same width at rest (clear) and focused, so focus never shifts the words; `useWebFocusRing(focused, onAccent?)` returns it.
- `Z`: base 0, raised 10, sticky 100, dropdown 1000, overlay 1100, modal 1200, popover 1300, toast 1400.

## Elevation
`elevationFor(level 0-4, dark, ink, os)`. Level 0 is null; above 4 clamps to 4. Light mode gives a `boxShadow` that grows with level.
Dark mode on iOS and web gives null: use `extras.raised` (levels 1-2) or `extras.overlay` (3-4) as the surface instead. Android adds `elevation = level * 2`.

## Extra colours (27 keys)
- Surfaces: `raised`, `overlay`, `inverseSurface`, `inverseInk`, `inverseAccent`.
- Ink: `disabledInk` (3:1 against the page and `disabledFill`), `placeholder` (4.5:1), `disabledFill`.
- Interaction: `accentHover`, `accentPressed` (accent ink stays 4.5:1), `hoverFill`, `pressedFill`, `selectedFill`, `focusRing`, `focusRingOnAccent`.
- Status: `dangerSoft`; `warning`, `warningSoft`, `onWarning`, `warningText`; `info`, `infoSoft`, `onInfo`, `infoText`. `*Text` is 4.5:1 on the page and its soft tint; `on*` is 4.5:1 on its solid.
- Controls: `track`, `trackOn` (3:1 on the page), `edge` (alias of `tabLine`).

All are checked in all 40 sets (10 themes x light/dark x normal/high contrast) by `src/native/__tests__/foundation.test.tsx`.
Warning and info use the same hues in every theme, like `safe` and `danger`.
