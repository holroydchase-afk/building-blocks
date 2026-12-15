# Sage look and one web token sheet (SAGE)

Chase, Dec 15: "one set of color, type and focus tokens used by both" Building Blocks and the studio's web platform, with dark mode and consistent focus styles.

## Problem
Building Blocks already has light and dark colour roles, a type scale, spacing, radius and a focus ring. A web product that is not React Native (plain CSS, a docking shell) can only use them through `themes.css` and `semantic.css`, which cover the built-in themes, hold colours only, and are not built for a custom palette. So the platform hard-codes its sage colours and has no dark mode.

## What ships
- `SAGE_PALETTE` (`src/native/palettes.ts`, pure data, frozen): a ready look like `MONO_PALETTE`. Light is a white page, dark green words and sage edges (#5B7F6A); dark is a dark green page with pale sage words. Use it with `<ThemeProvider palette={SAGE_PALETTE}>`.
- `paletteCss(palette, { prefix, selector, fontFamily, header })`: one stylesheet for any custom palette. Every semantic role (`--bb-background` ... `--bb-raised`) for light on `:root`, dark under `prefers-color-scheme: dark` unless `data-mode="light"`, `data-mode="dark"` to force dark, `data-contrast="more"` for the high-contrast set; `color-scheme` set in each. Non-colour tokens once: `--bb-text-<style>-size/-leading`, `--bb-space-*`, `--bb-radius-*`, `--bb-target-min`, `--bb-focus-width`, `--bb-focus-offset`, `--bb-font-body`. Unsafe prefix, selector or font fall back to defaults.
- `docs/design/sage.css` generated from it, exported as `@holroyd/building-blocks/sage.css`.

## Tests (SAGE-1..SAGE-9, `src/native/__tests__/sageTokens.test.ts`)
Every text pair is 4.5:1 or more in light, dark and both high-contrast sets (WCAG 2.2 AA 1.4.3); body and secondary words reach 7:1; focus ring, field edges and tracks reach 3:1 (1.4.11, 2.4.13); the CSS carries every role in every block; the committed sheet equals the generator.

## Not in scope
Removing or renaming any existing theme or export; the fruit themes and Easy view still leave per THEMES-EXIT. No publish or deploy.
