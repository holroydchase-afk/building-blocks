# Themes and Easy view leave the base (two steps)

Chase's call (Dec 3, confirmed Dec 6): the base ships one clean default look. The fruit themes and Easy view move out. Done in two steps so Hearth never breaks.

## What moves where
- The nine fruit themes (`avocado` to `red-cabbage`; the `BASES` colors in `src/native/tokens.ts`, `THEME_NAMES`, `docs/design/themes.css`, `tests/fixtures/fruit-palettes.json`) go to holroydchase-afk/fruit-palettes as plain data (`palettes/fruit-themes.json`, fruit-palettes PR 5). Paper stays.
- Easy view (`./easy-view` entry, `EASY_VIEW_PRESET`, the `easy` type set in `TYPE_TABLE`, the `easyView` option) goes to Hearth as its own preset. The base keeps the generic `preset` slot (type set, minimum target, roomy), which any product can use.

## Step 1 (this change, additive only)
Copies exist in the new homes; this repo only gains this note and "Moving out" comments. No export removed, Hearth's pin (6b8c07f) is unaffected. Hearth plan: hearth intake 255.

## Step 2 (needs Chase's go to merge a major and to publish)
Start only when (a) Hearth's merged main no longer imports `./easy-view`, `easyView` or a fruit theme name (evidence: the Hearth PR under intake 255, owner the Hearth thread, checked at its next bump PR) and (b) `scripts/hearth-gate.sh` passes against Hearth main. The daily release run must not tag or publish this major until Chase says go.

Before starting: the palettes and preset in their new homes match this repo's `tests/fixtures/fruit-palettes.json` and `EASY_VIEW_PRESET`; and a repo-wide grep lists every hit (about 57 files mention Easy view, about 53 the fruit themes: src, tests, docs, `create-app/template`, `site/`, `.storybook`, goldens, `llms.txt`) as the checklist.

Done means: the exports are removed (fruit entries of `THEME_NAMES`, fruit `BASES`, `./easy-view`, the `easyView` shim, matching tests and stories); goldens, `themes.css`, tokens JSON and `llms.txt` regenerate in the same PR; a test shows an arbitrary preset still sets type set, minimum target and roomy; CLAUDE.md, README, AGENT.md, GETTING-STARTED and the site no longer mention the nine themes or Easy view; typecheck, lint and full jest green 3x; the major version is bumped with a migration note naming the replacement import; no npm publish until Hearth runs on it.

## Breaks if removed early
Hearth: `app/src/ui` (themes.test.ts, bbThemeHelper.test.tsx, bbDesignTokens.test.ts, typeScale.test.tsx, hearthTheme.tsx) and its Preferences, tab bar and demo screens.

## Rollback
Step 2 is undone by a revert PR. A published major cannot be recalled, so npm publish waits until Hearth runs on the new version.
