# SPEC-SEMANTIC-TOKENS: surface/foreground roles, CSS, Figma variables, motion recipes (PR A)

Source: Chase's coordinator and the component-gaps thread (Dec 3). Scope is decided; this spec does not reopen it.
Why: HANDOFF "Who has what" says this thread leads `/native` tokens; components (SPEC-COMPONENT-GAPS) and any web or Figma consumer need role names (`primary` / `primary-foreground`) instead of raw `Colors` keys. Goal fit: serves the CLAUDE.md two-tier accessibility contract (4.5:1 text, 3:1 marks in every theme and mode) and "Tokens are pure data".

## Reuse call
Build `semantic.ts` (thin mapping over `paletteFor` and `paletteExtrasFor`, no new colours); reuse `tokensExtra` helpers; skip any Figma or Tailwind library (no new dependency). Checked: no `semantic*` file, `--bb-` variable or Figma output exists yet; `MOTION` has duration and easing only.

## Rules that bind this PR
- ADDITIVE ONLY. `portableTokens()`, `themesCss()`, `docs/design/tokens.json`, `themes.css` and `tests/fixtures/seed-*` do not change (byte-locked by `parityGoldens.test.ts`).
- `src/native/theme.ts` is held by another thread: not touched. `theme.semantic` is a follow-up after that PR merges.
- No new raw colour. Every role is one entry in ONE mapping table in `semantic.ts`; CSS, Figma, JSON and the docs table are generated from or tested against it.
- No product app names in `src/` or `docs/` (existing grep test). No new dependency, no npm publish.

## The 43 roles and where each comes from (default mapping; the tests decide)
- Surfaces with foregrounds: `background`/`foreground` = bg/ink; `card` = surface; `popover` = extras.overlay (ink on it); `primary` = accent / accentInk; `secondary` = fill / ink; `muted` = fill / muted; `accent` = extras.selectedFill (the subtle selected fill, NOT the brand accent) / ink; `destructive` = danger / onDanger; `inverse` = inverseSurface / inverseInk.
- Status, each with `-foreground`, `-soft`, `-text`: `destructive-soft` = dangerSoft, `destructive-text` = dangerText; `success` = safe, foreground = the mode's onDanger value (white light, black dark; no new colour), soft = safeSoft, text = safe; `warning` and `info` from the extras of the same names (`on*`, `*Soft`, `*Text`).
- Lines and controls: `border` = line; `border-strong` = edge; `input` = edge; `ring` = focusRing; `track` = extras.track; `track-on` = extras.trackOn.
- Other: `disabled`/`disabled-foreground` = disabledFill / disabledInk; `placeholder`; `overlay` = scrim (rgba, a dimmer, NOT extras.overlay, which is the popover surface; docs say so); `raised` = extras.raised.
- Finding already known: `line` is a quiet hairline and is under 3:1, so `border` cannot meet 3:1. Resolution (reversible default): `border` is the decorative hairline (WCAG 1.4.11 exempt, asserted equal to `line`); the 3:1 duty sits on `border-strong`, `input`, `ring`, `track`, `track-on`. `disabled-foreground` is 3:1 (inactive controls are exempt from 4.5:1, matching `disabledInk`). If any other pair fails in any of the 40 sets, the test names it and the mapping derives it with `mix` and `contrast` as `paletteExtrasFor` does; it never adds a raw hex.

## Numbers that must agree
Figma channel = `round(byte / 255, 6 decimals)`; round-trip `round(x * 255)` returns the source byte for all 256 values. One rule, used by Figma output and by the docs table. `overlay` becomes {r 0, g 0, b 0, a 0.45}. `STATE.disabledOpacity` stays 0.4 (open question for later: Untitled UI uses 50 percent plus disabled tokens; not changed here).

## Critical path
1. M1.1 qa-tdd: failing tests for SEM-1 to SEM-17 (red for the right reason: `semantic.ts` missing). 1 session, next session (Dec 4).
2. M1.2 engineer: `semantic.ts`, mapping table, `semanticFor(os, dark, theme, high)`, index export; SEM-1 to SEM-6 green. 1 session.
3. M1.3 engineer: `MOTION_RECIPES` (press fast/standard/opacity+transform; fade base/standard/opacity; slide base/decelerate/transform; sheet slow/decelerate/transform; toast base/decelerate/opacity+transform; collapse base/standard/height+opacity), `cssEasing(name)`, `semanticCss({prefix})`, `docs/design/semantic.css`, `semantic-tokens.json`; SEM-7 to SEM-11, SEM-16 green. 1 session.
4. M1.4 engineer: `figmaVariables()` and `docs/design/figma-variables.json`; SEM-12 to SEM-15 green. 1 session.
5. M1.5 docs and gates: `SEMANTIC-TOKENS.md` (role table generated or tested against the mapping, CSS use, shadcn names and our differences, Untitled UI equivalents), `FIGMA.md`, TOKENS-EXTRA.md gains the recipes, HANDOFF follow-ups; full suite 3x, typecheck, lint; ux-reviewer on the docs. 0.5 session.
Done definition (stale artifacts): TOKENS-EXTRA.md, README token-commands line, HANDOFF "Who has what" and follow-ups. States: merged (suite green), Figma import verified (NOT done; owed to a person with REST access), consumer bump (Hearth not asked to change). README may say "Figma variables payload generated" only; never "works in Figma".

## Figma output
`figmaVariables()` builds the Variables REST payload (`variableCollections`, `variableModes`, `variables`, `variableModeValues`). One collection per theme (10) with modes Light, Dark, Light high contrast, Dark high contrast (Professional allows 4); same names in each (`color/primary`, `color/primary-foreground`, ...). One single-mode `Foundation` collection: space, radius, target, type size and line height (standard set only; Easy view is set aside), motion duration (FLOAT ms), z, state opacities; easing as STRING `cubic-bezier(...)`. Ids are `bb:<collection>:<name>`. `FIGMA.md`: apply needs Enterprise REST access; otherwise `semantic-tokens.json` for a variables-import plugin or Figma's DTCG import (both unverified by us). We have NOT imported it into a real Figma file; the first real run is a named owed step.

## Follow-ups (wait for the theme.ts PR)
`theme.semantic`; kit.tsx literal `Animated.timing` durations at the fade (200, = base) and the press scale (120, = fast), to read `theme.motion`. Listed in HANDOFF, not edited.

Rollback: revert the merge commit. The change is additive and nothing imports the new names until a consumer opts in, so a revert breaks no one.

## Not doing
Hover/pressed roles per surface, chart and sidebar roles, Tailwind preset, DTCG export, Easy view type in Figma, auto-import script, changing `disabledOpacity`.

## Defaults taken (no answer needed before morning)
`border` hairline exemption; `success-foreground` reuses onDanger values; Foundation carries the standard type set only; `semanticCss` with an invalid prefix (not lowercase letters, digits, hyphens) falls back to `bb`.

lint-ok: SL-7 nothing is published or released here (no npm publish); the README and docs claims are checked by grep criteria SEM-19 on the merged branch, not a registry version

```spec
verdict: ready
bet: web and Figma consumers and the component lane read one role table instead of raw colour keys; proven when all 43 roles pass contrast in 40 sets and the generated files match their goldens
lane: logic
touches: non-live
step: M1.1 | Failing tests for the role table, CSS, JSON, Figma and motion recipes | SEM-1 to SEM-17 red for the right reason | 1 session
step: M1.2 | semantic.ts mapping table and semanticFor, exported | SEM-1 to SEM-6 green | 1 session
step: M1.3 | MOTION_RECIPES, cssEasing, semanticCss, semantic.css and semantic-tokens.json goldens | SEM-7 to SEM-11 and SEM-16 green | 1 session
step: M1.4 | figmaVariables and figma-variables.json golden | SEM-12 to SEM-15 green | 1 session
step: M1.5 | Docs, HANDOFF follow-ups, suite 3x, ux-reviewer on docs | SEM-18 and SEM-19 met and full suite green 3x | 0.5 session
criterion: SEM-1 | auto | Given semanticFor for paper light, then it has exactly 43 keys, every value is #RRGGBB except overlay which is "rgba(0,0,0,0.45)"
criterion: SEM-2 | auto | Given all 40 sets, then each foreground pair (foreground, card, popover, primary, secondary, muted, accent, destructive, success, warning, info, inverse and the three -text roles on background) is at least 4.5:1
criterion: SEM-3 | auto | Given all 40 sets, then border-strong, input, ring, track and track-on are at least 3:1 against background, and border equals the line colour
criterion: SEM-4 | auto | Given all 40 sets, then disabled-foreground on disabled is at least 3:1 and placeholder is at least 4.5:1 on background and card
criterion: SEM-5 | auto | Given every theme and mode, then each of the 43 roles equals its mapping entry resolved against paletteFor and paletteExtrasFor, and the role table in SEMANTIC-TOKENS.md equals the generated table
criterion: SEM-6 | auto | Given theme "nope" or os ios, android and web, then the map equals paper or the web map (40 of 40 identical across os)
criterion: SEM-7 | auto | Given the PR, then parityGoldens and tokens tests pass without UPDATE_TOKENS and tokens.json, themes.css and tests/fixtures have 0 changed bytes
criterion: SEM-8 | auto | Given semanticCss with no options, then every variable starts "--bb-" (for example "--bb-primary") and 0 names are shared with themes.css; prefix "x" gives "--x-primary"; prefix "Bad Prefix" falls back to "--bb-"
criterion: SEM-9 | auto | Given semanticCss, then each of 10 themes has 5 blocks (root or attribute, prefers-color-scheme dark, data-mode dark, data-contrast more, both) with 43 role variables each, using the themes.css selector forms
criterion: SEM-10 | auto | Given the committed semantic.css, semantic-tokens.json and figma-variables.json, then each equals its generator output, UPDATE_TOKENS=1 rewrites it, and a second run gives 0 changed bytes
criterion: SEM-11 | auto | Given semantic-tokens.json, then it holds roles for 40 sets plus motion, space, radius, target (base 44), z and state (disabledOpacity 0.4)
criterion: SEM-12 | auto | Given figmaVariables, then there are 11 collections (10 themes with 4 modes named Light, Dark, Light high contrast, Dark high contrast, plus Foundation with 1 mode) and each theme has 43 COLOR variables with identical names such as "color/primary"
criterion: SEM-13 | auto | Given figmaVariables twice, then ids are identical, unique, shaped "bb:<collection>:<name>", and every variableModeValues entry points to an existing variable and mode (43 x 4 x 10 colour values)
criterion: SEM-14 | auto | Given every role colour and all 256 bytes, then channel = round(byte/255, 6 places) round-trips to the same byte, overlay is {r:0,g:0,b:0,a:0.45} and opaque colours have a 1
criterion: SEM-15 | auto | Given Foundation, then numbers are FLOAT (space 6, motion duration 0, 120, 200, 320, z 8, state 5) and easing is STRING "cubic-bezier(0.2, 0, 0, 1)" for standard
criterion: SEM-16 | auto | Given MOTION_RECIPES, then it has 6 keys (press, fade, slide, sheet, toast, collapse), each duration kind and easing name exists in MOTION, cssEasing("nope") equals standard, and both are exported from tokensExtra and index while motionFor tests stay green
criterion: SEM-17 | auto | Given semantic.ts, then it imports 0 modules from react or react-native, theme.ts and package.json dependencies are unchanged, and the product-word grep of src and docs finds 0 hits
criterion: SEM-18 | manual | Given SEMANTIC-TOKENS.md and FIGMA.md, then a reviewer finds each shadcn name mapped or marked different (accent, destructive-soft) and the line "not imported into a real Figma file"
criterion: SEM-19 | auto | Given README and docs, then "Figma variables payload generated" appears 1 time and "works in Figma" appears 0 times
cut: theme.semantic | theme.ts is held by another thread; follow-up after that PR merges
cut: kit.tsx duration literals | edit waits for the theme.ts PR; listed in HANDOFF
cut: Easy view type in Figma | Easy view is set aside (Chase, Dec 1)
cut: Tailwind preset and DTCG export | not needed to prove the bet
cut: changing disabledOpacity | stays 0.4; Untitled UI 50 percent is an open question only
risk: A pair fails contrast in some of the 40 sets | SEM-2
risk: border hairline cannot reach 3:1 | SEM-3
risk: Unprefixed or prefixed names collide with themes.css | SEM-8
risk: Figma payload shape is unverified against a real file | SEM-12
risk: Generated files drift from generators | SEM-10
risk: Index export conflicts with the theme.ts PR | SEM-17
handoff: qa-tdd | failing tests SEM-1 to SEM-17 in new test files, goldens regenerated with UPDATE_TOKENS=1 only after green | red for the right reason
handoff: engineer | build M1.2 to M1.4 once red | SEM-1 to SEM-17 green, suite 3x
handoff: ux-reviewer | read SEMANTIC-TOKENS.md and FIGMA.md for plain words | no P0 or P1
```
