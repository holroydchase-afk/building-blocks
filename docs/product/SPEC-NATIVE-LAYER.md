# SPEC-NATIVE-LAYER: the `/native` layer (task 1a + 1b)

Source: seeded once from Hearth's `app/src/ui` (`theme.ts`, `tokens.ts`, `kit.tsx`, `typing.ts`, `tabBarSpace.tsx`) and never copied from a product again. Product words are removed; Pieces that carried Hearth's words (FaceTile, AddTile, AddPhotoCard, PostcardStamp, STAMP_MARK, EMOJI_GLYPH) are queued to move here as neutral components (Chase, Nov 26: nothing generic stays in the product).

Job: one typed, accessible set of tokens, theme and components that any studio Expo app (and MVP-o-matic's `create-app`) imports from `@holroyd/building-blocks/native`.
Done when: every CL criterion below has a passing test, the suite is green 3x, `build-storybook` succeeds, lint is clean in strict mode.
Stop rule: nothing product-specific is added (no product words, no product API types). Generic code moves here even if only one product uses it today, because other products and pipelines pull from this library.

## Acceptance criteria

- CL-1 Scripts `typecheck`, `lint`, `test`, `build-storybook` exist and exit 0; CI (`ci.yml`) runs all four on every PR.
- CL-2 `package.json` `exports` has `./native` with types; one public entry (`src/native/index.ts`) exports everything public, nothing deep-imported.
- CL-3 `src/native/tokens.ts` is pure data: it imports neither `react` nor `react-native`.
- CL-4 TYPE scale: standard body 17/22, easy body 21/26; no easy style is under 17; only secondary styles (callout..caption2) are under 17 in standard.
- CL-5 SPACE, RADIUS and `MIN_TARGET = 48` are exported and typed.
- CL-6 Themes: Paper plus the nine fruit themes, light and dark, plus the high-contrast set, via `paletteFor(os, dark, theme, highContrast)`.
- CL-7 Contrast: for every theme, mode and set, ink on bg and surface is at least 7:1 (4.5:1 in standard sets where Hearth's tests allow), muted 4.5:1 on bg and fill, accent 4.5:1 on bg, fill and accentSoft.
- CL-8 `portableTokens()` equals the committed `tokens.json`; `themesCss()` equals the committed `themes.css` (golden, regenerate with `UPDATE_TOKENS=1`).
- CL-9 `themes.css` uses `data-theme` (not a product attribute) and `--font-body` is `system-ui` first.
- CL-10 No product words: a grep over `src/`, `docs/`, `.storybook/`, `tokens.json` and `themes.css` finds no "hearth", "grandparent", "postcard", "family" or "circle".
- CL-11 Font is configurable: `ThemeProvider` takes an optional `fonts` map; default is the system font. No font package is a dependency.
- CL-12 Icons are pluggable: `IconProvider` takes a renderer; the default renders an accessible text glyph fallback on web and `expo-symbols`/Material name on native. Icons take `{ sf, md }` names.
- CL-13 `Txt` scales with the phone's text size (never `allowFontScaling={false}`) and takes a `style` from TYPE.
- CL-14 `Button` and `IconButton` have an accessible role, a label, a visible word under or in the control (IconButton: caption below), and a hit area of at least 48pt.
- CL-15 `Field` has a visible label, an accessible name, error text announced, and a 48pt height.
- CL-16 `Choice`, `MenuRow`, `Card`, `GroupedSection`, `Screen`, `Loading`, `Notice` expose roles and labels; `Notice` uses a live region.
- CL-17 `AlertDialog` and `BottomSheet` trap nothing silently: both have a visible close or cancel action and an accessible label.
- CL-18 `ThemeProvider` switches theme, dark mode and Easy view; components re-render with the new colors and sizes.
- CL-19 Every exported component has a story file with `Light`, `Dark` and `EasyView` stories and a docs page `docs/components/<Name>.md` (what it is for, props, do and don't, accessibility note).
- CL-20 Every source file starts with the SPDX header and copyright; `NOTICE` records the Hearth seed and date.
- CL-43 `ErrorState({ title?, line, onRetry, retryLabel = 'Try again', testID? })`: a polite live region, an optional header title, the line and a tinted 48 pt Button; every word is a prop with a plain default.
- CL-44 `EmptyState({ title, line, button?: { label, onPress, busy?, text? }, testID? })`: a header title, a muted line and an optional tinted 48 pt Button (busy is announced and does not fire).
- CL-45 `Chip({ icon, label, set, onPress, testID? })`: a quiet pill with icon and words, at least 48 pt (60 in Easy view), label up to 2 lines, headline style when `set`, `accessibilityState.selected` from `set`.
- CL-46 `SearchField({ label, hint?, onPress, testID? })`: drawn as a field but one 48 pt button that opens search elsewhere (no text input), quiet fill (never the accent), `accessibilityLabel` = label, `accessibilityHint` = hint.
  CL-43..CL-46 all: role, label and visible word, text scales (never `allowFontScaling={false}`), every style 17 or more in Easy view, readable in every theme, mode and high-contrast set, no product words and no "photo" in new text, a story file (Light, Dark, EasyView) and a docs page.
- CL-55 `Badge({ count?, label?, tone? = 'accent' | 'neutral' | 'danger', testID? })`: a count pill ("99+" over 99) or a dot; hidden when count is 0, negative or NaN and there is no label, or when there is neither; `label` is the spoken name (no default wording); text on the fill 4.5:1 in every theme; not interactive.
- CL-56 `ListRow({ title, subtitle?, leading?, value?, badge?, chevron?, onPress?, selected?, testID? })`: generalises MenuRow; a button only with `onPress` (48 pt, 60 in Easy view), label "title, subtitle, value, badge label" in that order; body title, muted subtitle and value; wraps, never clips; no separator of its own.
- CL-57 `Row({ gap? = 'md', align?, justify?, wrap?, children, testID? })`: a row layout using SPACE tokens only, `flexDirection: 'row'` so it flips in right-to-left; no accessible role.
- CL-58 `Stack({ gap? = 'md', align?, children, testID? })`: a column layout using SPACE tokens only; no accessible role.
- CL-59 `ScreenHeader({ title, subtitle?, folded?, testID? })`: a level-1 header in largeTitle that folds into a compact bar (headline, min height 44, solid page background); a header in both states; no animation with Reduce Motion; Easy view uses the Easy sizes.
  CL-55..CL-59 all: role, label and visible word, text scales (never `allowFontScaling={false}`), every style 17 or more in Easy view, readable in every theme, mode and high-contrast set, no product words and no "photo" in new text, a story file (Light, Dark, EasyView) and a docs page.
- CL-70 `mosaicShape(n)` (`{ big, small, more }`: 1 = big; 2 = two small; 3 = big and two small; 4 or more = big, three small, `more = n - 4`; zero, negative, NaN and non-integer counts are all zeros), `mosaicTiles(n, single?)` (`{ aspect, wide }[]`: wide 3:2 first, or the single shape; small tiles 4:5 when there are two, else squares; at most 4) and `clampAspect(item?)` (width over height clamped to 0.8..1.5; 4:3 when missing, zero or NaN). Pure: `src/native/mosaic.ts` imports no React.
- CL-71 `ImageTile({ children, onPress?, label, extra?, compact?, testID? })`: a `RADIUS.photo` tile that clips its children, in a `photoShadow` wrapper in light mode (none in dark), never under 48 pt; a button named `label` only with `onPress`; `extra > 0` draws a solid dark chip "+extra" bottom-right (headline style, white, the same in light and dark, 7:1, scales up to `LABEL_SCALE_CAP`, 17 or more in Easy view).
- CL-72 `Mosaic({ items, renderItem, labelFor, onOpen, testID? })`: at most 4 `ImageTile`s by CL-70 (16 pt corners, 8 pt gaps); the app draws each item (`renderItem(item, { index, wide, compact })`), supplies every spoken name (`labelFor(index, total, extra)`, no default wording) and handles the open (`onOpen(index)`, index in the full list); null when empty; keyed by `id` (duplicates do not crash); a `renderItem` that throws gives an empty tile, never a blank mosaic.
  CL-70..CL-72 all: role, label, 48 pt target, text scales (never `allowFontScaling={false}`), every style 17 or more in Easy view, no product words and no "photo" in new text, a story file (Light, Dark, EasyView; Mosaic with 1, 2, 3, 4 and 9 items) and a docs page.

## Out of scope here
`/platform`, `/app-kit`, `/chat`, `create-app`, Hearth's hand-over PR (1f), MVP-o-matic hook (1g).
