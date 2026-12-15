# qa-tdd run: A11Y-P2-7..A11Y-P2-11 names and labels

Branch duet/a11y-p2-names, start commit 54ee2cf (stacked on duet/a11y-web-focus, PR 178, which carries PR 177). Tickets from docs/product/A11Y-CODE-FOLLOWUPS.md (P2). Tests in src/native/__tests__/a11yNamesP2.test.tsx; platform from the ThemeProvider `os` prop.

## Red (before any fix), each committed `[qa:red <ID>]`
All five reproduced on the start commit:
- A11Y-P2-7 Avatar: 4 failed, 1 passed. `decorative` with `onPress` gave a button that getByRole could not find on ios, android and web (accessibilityElementsHidden, no-hide-descendants, aria-hidden), and no dev warning.
- A11Y-P2-8 AvatarTile: 11 failed, 3 passed. Counts NaN, -1, 0, Infinity, -Infinity drawn and spoken; 1.5 read "1.5 people"; across 0, -2, NaN, Infinity, 0.5 gave widths of Infinity, -50, NaN, 0 and 200 percent.
- A11Y-P2-9 IconButton: 4 failed, 5 passed. A label without the visible word ("Share this item" with "Send", "Compartir" with "Share", "Save" with "Save changes") stayed the name; Button names those by the word.
- A11Y-P2-10 ImageTile: 3 failed, 2 passed. onPress with no label, '' or '   ' gave a button named '' or blank, and no warning.
- A11Y-P2-11 VideoPlayer: 3 failed (ios, android, web), 1 passed. The English word Pause was drawn beside a translated label.
Test bug (mine): the first A11Y-P2-11 red test used sound labels that did not contain their words ("Quitar el sonido" with "Sin sonido"), which Button's label-in-name guard rightly renames, so it could never pass. Corrected in its own `[qa:pre]` commit before the fix, and re-run red on the old code (3 failed, 1 passed, same reason).

## Fixes (each its own `[qa:fix]` commit, no test file touched)
- A11Y-P2-7 Avatar: `decorative` only hides an avatar without onPress; with onPress a dev build warns once.
- A11Y-P2-8 AvatarTile: count and across go through one rule (whole number above 0, floored, the Tabs badgeText rule). No count: no count line and the name is "<name>, picked" or "not picked". across under 1 or not finite is one tile to the row.
- A11Y-P2-9 IconButton: uses Button's label-in-name guard, now one shared helper (labelInName) in kit.tsx.
- A11Y-P2-10 ImageTile: onPress with no label, or a blank one, is named "Open" (VideoPoster's openLabel default word) and a dev build warns once. A blank label without onPress is now a plain decorative view.
- A11Y-P2-11 VideoPlayer: pauseText, playText, soundOnText, soundOffText props with the English defaults; A11Y-FIX-4 (error line announcement) untouched.

## Post-build tests (`[qa:post]`) and the bug they found
Production builds (__DEV__ false) do not warn and still name or expose the button; dropping and re-adding onPress on a decorative Avatar; counts 0.999, 1e-9, -0.5, 99.9, 2.0, 1e6 and a string count from an untyped caller; across 1, 2.9, 3, 4 (whole numbers unchanged); blank IconButton words keep the label; disabled and busy keep the guarded name on ios, android, web; the large content title stays the word; ImageTile fallback is exactly "Open", disabled, warns once across rerenders with new closures; VideoPlayer: an untranslated label is replaced by the word, a new file keeps the words, the error state keeps Try again and Close.
QA-R1 found by a post test: a blank pauseText or soundOffText drew an icon with an empty word (baseline: a visible word on every tappable control). Red committed `[qa:red QA-R1]` (2 failed), fixed in `[qa:fix QA-R1]`: a blank word is passed as no word, so Button shows the label (closeText too, which had the same gap before this branch).
Boundaries covered for count and across: 0, negative, NaN, Infinity, -Infinity, fractions above and below 1, very large, a non-number string. Not covered: missing (undefined) across; dates and time zones do not apply.

## Runs
- `node scripts/qa-run3.mjs --name jest -- npx jest --ci --maxWorkers=1`: 13840/0 x3, green.
- `npm run typecheck`: ok. `npm run lint`: 0 errors, 1 warning (Switch.tsx:65 inline style, from the earlier A11Y-FIX-6 branch, not touched here).
- `npm run test:scripts` once: 277 pass, 3 fail (CL-5 in lean-core-wave1, the known shallow-clone failures), the rest skipped or todo.
- `node --test scripts/tests/site-a11y-notes*.test.mjs` after the doc edits: 125 pass, 0 fail.
- `qa-cycle verify --base 54ee2cf`: fails with one reason, "QA-R1: red commit 24ba67b adds no test". The commit adds an `it.each(` test, which qa-cycle's declaration pattern (`test(` or `it(` only) does not count (QA-R2).

## Decisions
- AvatarTile count 0 now shows and says no count (was "0 people"), per the ticket's rule; 1.5 reads "1 person" (floored, as Tabs badgeText does).
- ImageTile fallback name is "Open" (English, not translatable; apps translate by passing label). The fallback does not mention a "+N" chip.
- IconButton and Button share one helper, so the two guards cannot drift.
- QA-R1 fix also covers closeText.

## Misses (for the main session to log; not written to the inbox from this branch)
- Wrote a translated test fixture whose labels did not contain their words, against the repo's own label-in-name rule (QA-R3 test bug).
- Committed a red test as `it.each` only, which the ledger does not count (QA-R2).

## Findings
QA-R1 | P2 | src/native/components/VideoPlayer.tsx | a blank pauseText, playText, soundOnText, soundOffText (or closeText) drew a control with no visible word; fixed in d70f607 | src/native/__tests__/a11yNamesP2.test.tsx
QA-R2 | P2 | scripts/qa-cycle.mjs DECL | `it.each(` and `test.each(` declarations are not counted, so a red commit made only of them fails verify as "adds no test" | none
QA-R3 | P2 | src/native/__tests__/a11yNamesP2.test.tsx | test bug: the first A11Y-P2-11 red test's sound labels left out their words; corrected in a separate [qa:pre] commit before the fix | src/native/__tests__/a11yNamesP2.test.tsx
QA-R4 | P2 | src/native/kit.tsx Button and IconButton | a blank `text` ('' or spaces) still draws an empty word (the name keeps the label); VideoPlayer now guards its own words, but Button and IconButton callers can still make an icon-only or empty control | none
QA-R5 | P2 | real devices and browsers | VoiceOver, TalkBack and a browser screen reader reading the new names, and the dev warnings in a real Metro build, are proven only in the jest renderer | none

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: A11Y-P2-7..A11Y-P2-11 name and label fixes (Avatar, AvatarTile, IconButton, ImageTile, VideoPlayer), red tests, fixes, post tests, docs
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | checked Avatar, IconButton, ImageTile, VideoPlayer, label (batch-4 QA-R5, batch-5 QA-R5, batch-10 QA-R10 describe the same gaps; no fix before this branch)
tool: Bash | ok | red runs before each fix: 4, 11, 4, 3 and 3 failed
tool: qa-run3 | ok | jest 13840/0 x3
tool: Bash | ok | typecheck ok, lint 0 errors 1 warning, test:scripts 3 CL-5 failures from the shallow clone, site-a11y-notes 125/0
tool: qa-cycle | failed | verify --base 54ee2cf: red commit 24ba67b adds no test (it.each not counted, QA-R2)
tool: agent-guard | ok | cost
verdict: green
findings: 5
p0: 0
artifact: src/native/__tests__/a11yNamesP2.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
