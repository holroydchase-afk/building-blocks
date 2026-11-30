# Theme helpers (BBT-1..BBT-5)

Small pure helpers and generator options in `@holroyd/building-blocks/native`. All of them live in `src/native/tokens.ts` (no React, no React Native) except the two focus helpers, which are in `kit.tsx`.

## Gestures and type
- `pinchZoom(ratio, zoomed)`: after a two-finger pinch (`ratio` = finger distance at the end over the start), a spread of 25% or more zooms in, a squeeze of 20% or less zooms out, anything between (or not a number) keeps `zoomed`.
- `textStyle(name, easyView, emphasized?)`: one named style as a fresh copy `{ weight, fontSize, lineHeight }`. `emphasized` changes only the weight to `semibold`. It names no font; `useTheme().text` adds the product's font.
- `STAMP_MARK` (`{ fontSize: 17, lineHeight: 18 }`): a small fixed mark that is hidden from screen readers and does not scale (a date stamp's month and day).
- `EMOJI_GLYPH` (`{ fontSize: 22, lineHeight: 28 }`): a single emoji glyph, title2's size and leading in the standard set.

## Screen look
- `ScreenLook` is `'system' | 'light' | 'dark'`; `SCREEN_LOOKS` lists them in that order.
- `isDark(look, phone)`: `system` is dark only when the phone says `'dark'`; light and dark ignore the phone.
- `statusBarStyle(dark)`: `'light'` icons on a dark screen, `'dark'` on a light one.
- `nativeScheme(look)`: what the phone's own parts (tab bar, keyboard, alerts) are told: `'unspecified'` for `system`, otherwise the look.

## Focus ring
- `useWebFocusRing(focused)`: on the web a 2 pt edge, accent when focused and clear at rest (so focusing never shifts the words); `null` on iPhone and Android.
- `noWebOutline()`: `{ outlineStyle: 'none' }` on the web, `{}` on phones. Use both on a rounded input; `Field` does.

## Generated files
`portableTokens(options?)` writes `docs/design/tokens.json` and `themesCss(options?)` writes `docs/design/themes.css`. With no options both give today's studio output byte for byte (the golden files). A product passes its own words; numbers and colours never change.

| Option | On | Effect |
|---|---|---|
| `name` | `portableTokens` | The start of the description: `"<name> design tokens, generated from ..."` (default `Studio`). |
| `description` | `portableTokens` | The whole description line, replacing the generated one. |
| `font` `{ description, rules }` | `portableTokens` | The `font` block becomes `{ family: description, weight, rules }` instead of the system stack words. |
| `fonts` `{ regular, semibold }` | `portableTokens` | Each text style in `type` carries `fontFamily` (semibold styles get the semibold name, the rest the regular one) instead of `weight`, as a product that bundles its fonts writes them. |
| `attribute` | `themesCss` | The attribute that picks a theme on `<html>` in every selector (default `data-theme`). |
| `header` | `themesCss` | The opening comment block, as one string. |
| `fontFamily` | `themesCss` | The `--font-body` value (default the system stack). |

```ts
import { portableTokens, themesCss } from '@holroyd/building-blocks/native';

const tokens = portableTokens({ name: 'Acme', font: { description: 'Acme Sans (bundled)', rules: 'Regular for reading; semibold for titles.' } });
const css = themesCss({ attribute: 'data-acme-theme', fontFamily: '"Acme Sans", system-ui, sans-serif', header: '/* Acme themes. */' });
```
