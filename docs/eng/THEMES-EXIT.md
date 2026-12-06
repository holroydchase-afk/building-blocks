# Themes and Easy view leave the base (two steps)

Chase's call (Dec 3, confirmed Dec 6): the base ships one clean default look. The fruit themes and Easy view move out. Done in two steps so Hearth never breaks.

## What moves where
- The nine fruit themes (`avocado` to `red-cabbage`; the `BASES` colors in `src/native/tokens.ts`, `THEME_NAMES`, `docs/design/themes.css`, `tests/fixtures/fruit-palettes.json`) go to holroydchase-afk/fruit-palettes as plain data (`palettes/fruit-themes.json`, fruit-palettes PR 5). Paper stays.
- Easy view (`./easy-view` entry, `EASY_VIEW_PRESET`, the `easy` type set in `TYPE_TABLE`, the `easyView` option) goes to Hearth as its own preset. The base keeps the generic `preset` slot (type set, minimum target, roomy), which any product can use.

## Step 1 (this change, additive only)
Copies exist in the new homes; this repo only gains this note and "Moving out" comments. No export removed, Hearth's pin (6b8c07f) is unaffected. Hearth plan: hearth intake 255.

## Step 2 (after Hearth has switched, needs Chase's go to publish)
Delete the fruit entries of `THEME_NAMES`, the fruit `BASES` colors, `./easy-view`, the `easyView` shim and the matching tests and stories; regenerate `themes.css`, tokens JSON and llms.txt; bump the major version.

## Breaks if removed early
Hearth: `app/src/ui` (themes.test.ts, bbThemeHelper.test.tsx, bbDesignTokens.test.ts, typeScale.test.tsx, hearthTheme.tsx) and its Preferences, tab bar and demo screens.
