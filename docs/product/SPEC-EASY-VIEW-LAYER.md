# SPEC: Easy view as a separate opt-in layer (W2)

Why: the base kit targets mainstream consumers and follows Apple HIG, Material 3 and WCAG 2.2 (docs/design/STANDARDS.md). Easy view is Hearth's larger, roomier mode; it must be an add-on, not something the base components know about.

## Design
1. `ThemePreset` (src/native/preset.ts): `{ name, type, minTarget, roomy }`. `STANDARD_PRESET` is the default: standard type set, minTarget 44, roomy false.
2. `ThemeOptions.preset?: ThemePreset`. The theme exposes `theme.minTarget`, `theme.type`, `theme.roomy` and `theme.preset.name`. Components read only these.
3. New subpath `@holroyd/building-blocks/easy-view` (src/easy-view/index.ts) exports `EASY_VIEW_PRESET` (easy type set, minTarget 48, roomy true). Nothing under src/native/components or kit.tsx mentions Easy view.
4. Deprecated shim: `easyView: true` still works and equals `preset: EASY_VIEW_PRESET`; `theme.easyView` stays as a read-only boolean (`preset.name === 'easy-view'`). Hearth keeps working unchanged. An explicit `preset` wins over `easyView`.
5. The kit's four `easyView` branches (tile count style, AddCard disc 60/52, note tone, row wrapping) read `roomy` instead.
6. UX-R16 (shape, not hue): danger count badges (Badge tone danger, AppTabBar badge) get a 2 px ring in the page colour so they separate from an accent pill in dark mode by outline. Colours unchanged; 4.5:1 text contrast unchanged.
7. Baseline stays 44 pt on every platform (Chase). Material's 48 dp is noted in STANDARDS.md as met by the Easy preset; no platform split.

## Red tests (qa-tdd)
- EV-1 default theme: preset.name 'standard', minTarget 44, roomy false, type is TYPE.standard.
- EV-2 `preset: EASY_VIEW_PRESET`: minTarget 48, roomy true, type is TYPE.easy, no style under 17.
- EV-3 `easyView: true` shim equals the preset result (minTarget, type, roomy, theme.easyView true).
- EV-4 explicit preset wins over easyView.
- EV-5 source scan: no file under src/native/components, kit.tsx or src/chat contains `easyView` or "Easy view" outside theme.ts, ThemeProvider.tsx, tokens.ts and src/easy-view.
- EV-6 package.json exports `./easy-view`.
- EV-7 Badge tone danger and AppTabBar badge have a 2 px border in the page colour; other tones unchanged.
