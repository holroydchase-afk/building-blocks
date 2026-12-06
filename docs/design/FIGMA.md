# Figma variables

**Untested, and the Variables REST API needs a Figma Enterprise plan.** `figma-variables.json` is a Variables REST payload built from the same role table as the CSS. **It is not committed or published.** Build it with one command from a clone: `npm run build:figma` (Node 22.18 or newer) writes `docs/design/figma-variables.json`, byte for byte what `figmaVariables()` returns, and the file is gitignored. **It is not imported into a real Figma file, and nobody here has verified the shape against one.** The first real import is an owed step for a person with the right Figma access.

## What is in it

- Ten collections, one per theme (Paper and the nine fruits), each with four modes: Light, Dark, Light high contrast, Dark high contrast. The same 43 variable names in each (`color/primary`, `color/primary-foreground`, and so on).
- One single-mode `Foundation` collection: space, radius, tap target, text size and line height (the standard set only; Easy view is set aside), motion duration in milliseconds, easing as a `cubic-bezier(...)` string, layering (`z`) and state opacities.
- Ids look like `bb:<collection>:<name>` and never change between runs. Colour channels are 0 to 1, rounded to 6 places, and convert back to the exact byte.

## How to apply it (unverified)

1. (Untested; needs the Enterprise plan.) Post the payload to the file's variables endpoint (`POST /v1/files/:file_key/variables`) with a token that may write variables. Try it on a copy of a file first.
2. Without an Enterprise plan: use `semantic-tokens.json` with a variables-import plugin, or Figma's own import of design tokens. We have not tried either.

Regenerate with `UPDATE_TOKENS=1 npx jest src/native/__tests__/semantic`. Role names and values are described in `SEMANTIC-TOKENS.md`.
