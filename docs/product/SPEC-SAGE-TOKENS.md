# Sage look and one web token sheet (SAGE)

Chase, Dec 15: "one set of color, type and focus tokens used by both" Building Blocks and the studio's web platform, with dark mode and consistent focus styles.

## Problem
Building Blocks already has light and dark colour roles, a type scale, spacing, radius and a focus ring. A web product that is not React Native (plain CSS, a docking shell) can only use them through `themes.css` and `semantic.css`, which cover the built-in themes, hold colours only, and are not built for a custom palette. So the platform hard-codes its sage colours and has no dark mode.

## What ships
- `SAGE_PALETTE` (`src/native/palettes.ts`, pure data, frozen): a ready look like `MONO_PALETTE`. Light is a white page, dark green words and sage edges (#5B7F6A); dark is a dark green page with pale sage words. Use it with `<ThemeProvider palette={SAGE_PALETTE}>`.
- `paletteCss(palette, { prefix, selector, fontFamily, header })`: one stylesheet for any custom palette. Every semantic role (`--bb-background` ... `--bb-raised`) for light on `:root`, dark under `prefers-color-scheme: dark` unless `data-mode="light"`, `data-mode="dark"` to force dark, `data-contrast="more"` for the high-contrast set; `color-scheme` set in each. Non-colour tokens once: `--bb-text-<style>-size/-leading`, `--bb-space-*`, `--bb-radius-*`, `--bb-target-min`, `--bb-focus-width`, `--bb-focus-offset`, `--bb-font-body`. Unsafe prefix, selector or font fall back to defaults.
- `followDeviceContrast: true` (SAGE-10, QA-R3, Dec 19): the device's increased-contrast setting (`@media (prefers-contrast: more)`) also gives the high-contrast set, light and dark, unless the element has `data-contrast="standard"` (the opt-out, like `data-mode="light"` for dark). `data-contrast="more"` still forces it, and `data-mode` still picks light or dark. The three blocks are added at the end and only when the option is `true`, so with it off (the default) the sheet is byte-for-byte what it was before; the prefix and selector options apply to them too.
- `docs/design/sage.css` generated from it with `followDeviceContrast: true` (`UPDATE_TOKENS=1 npx jest sageTokens`), exported as `@holroyd/building-blocks/sage.css`.

## Tests (SAGE-1..SAGE-9, `src/native/__tests__/sageTokens.test.ts`)
Every text pair is 4.5:1 or more in light, dark and both high-contrast sets (WCAG 2.2 AA 1.4.3); body and secondary words reach 7:1; focus ring, field edges and tracks reach 3:1 (1.4.11, 2.4.13); the CSS carries every role in every block; the committed sheet equals the generator.

SAGE-10 resolves the cascade the way a browser does (specificity, then source order) for every mix of the device's dark and increased-contrast settings, `data-mode` (none, light, dark, auto) and `data-contrast` (none, more, standard), over `:root`, a class, an id and an element. On the values it resolves under `prefers-contrast: more`, in light, dark and both forced modes: the neutral and brand words (foreground on every surface, card, popover, secondary and accent foregrounds, muted-foreground, primary text, primary-foreground, inverse-foreground, placeholder) reach 7:1, the Easy view ink bar, without the Easy view preset; every other text pair (the status colours) keeps 4.5:1 or more; rings, edges and tracks keep 3:1. With the option off, four sheets hash the same as on main before the option existed.

## Not in scope
Easy view presets (the device setting gives the high-contrast colours only, not the Easy view sizes). Removing or renaming any existing theme or export; the fruit themes and Easy view still leave per THEMES-EXIT. No publish or deploy.
