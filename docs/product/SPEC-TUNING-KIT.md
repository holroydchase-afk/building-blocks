# SPEC-TUNING-KIT: a live tuning kit from the Hearth and Role Radar control packs

Sources (read only, nothing in either repo changed): Hearth `docs/eng/CONTROLS-INVENTORY.md` (Hearth PR 277: 24 app controls, 7 design testers T1..T7) and Role Radar `docs/eng/CONTROLS-INVENTORY.md` (Role Radar PR 115: 27 controls, Part 2 tools). Intake: building-blocks #155.
Bet (Chase, Dec 10-11): the testers are tools to fine-tune a UI, and later other parts of the pipeline. So the 9 shared parts are one **tuning kit**: live controls plus one place that holds the chosen values and exports them. Agents and the MVP pipeline can read the knob list, set values and read the export, with no screen needed.
Subpath: `@holroyd/building-blocks/tuning` (one entry, `src/tuning/index.ts`). Pure core first, then React Native parts built on `/native` (Slider, Tabs, ButtonGroup, Switch, Field, Button). MIT, SPDX header, no product words in `src/` (a test greps), no network, no telemetry. TDD: red committed first, then green 3x.

## Ported / skip map

| Pack item | Call | Where it lands |
|---|---|---|
| Hearth tester parts 1..9 (T1..T7) | **Port** | `/tuning` (PRs A, B, C below) |
| Hearth #2 Light/dark picker, #1 Easy view row, #11 follow-the-phone | Covered by parts 3 and 7; phone-following hook already `useSystemAccessibility` | `/tuning` AppearanceSwitch, EasyViewSwitch |
| Hearth #14, #15 filter buttons, #21 calendar grid | Skip here: BB `ButtonGroup`, `Select`, `DatePicker` exist; only a label and 48 pt check is owed | later check, own PR |
| Hearth #17 Chip copy, #13 tab bar, #20 month-day picker (no-year mode) | Skip here: Hearth side or a `DatePicker` change | later |
| Hearth #3 theme swatch picker | Later PR E: generic swatch row, themes passed in | after A to C |
| Hearth #4..#10, #16, #18, #19, #22..#24 | Skip: product rules or backend | stays in Hearth |
| Role Radar #13 and #14 two-handle pay slider | **Port, own PR D** (`RangeSlider`, units a parameter, keyboard and drag tested) | `/native` |
| Role Radar #4, #16 segmented tabs and radio | Covered by `Tabs` and `ButtonGroup` | none |
| Role Radar #8, #9 toggle chips | `Chip` exists; check `aria-pressed` | later check |
| Role Radar #10 bottom sheet, #18 unsaved bar | `BottomSheet` exists; save bar later | later PR F |
| Role Radar #1, #2 tokens and font | Already BB tokens and themes | none |
| Role Radar gap 2 device-preference helper | `createPrefs` and `platform/kv` cover it | none |
| Role Radar rest (#5..#27) | Skip: app and domain specific | stays in Role Radar |
| Role Radar Part 2 "air slider, five-mock recolour" | Not in Role Radar; they are Hearth testers T6 and T1 | covered by parts 2 and 4 |

## Core (PR A, pure, no React)

- TK-1 `normalizeHex(text)`: `#abc`, `abc`, `#aabbcc`, any case, surrounding spaces become `#AABBCC`; anything else (empty, `#abcd`, `#ggg`, `red`) is `null`.
- TK-2 `checkReadability(fg, bg, need)` returns `{ ratio, need, pass }` using BB's `contrast`, ratio rounded to 2 places for display only (pass uses the exact ratio). `READABILITY_RULES` lists the BB rules: `ink` 7, `accent` 4.5, `edge` 3. An invalid hex gives `pass: false, ratio: 0`.
- TK-3 `createTuning(spec)` where spec is `{ knobs: Knob[] }` and each knob has a unique kebab-case `id`, a `label`, and one of: `option` (`options: {key,label}[]`, default key), `number` (`min,max,step,default`, optional `unit`), `toggle` (default boolean), `color` (default hex), `appearance` (`light | dark | system`, default `system`), `viewer` (`options` plus `easyView` default). Duplicate or non-kebab ids, an empty options list, `min >= max`, `step <= 0`, a default outside its range or not in options, throw at creation.
- TK-4 The store: `get()` returns the current values keyed by id; `set(id, value)` returns true when applied. Numbers clamp to range then snap to the step grid from `min`, with float noise removed (`0.1` steps give `0.3`, not `0.30000000000000004`). A value of the wrong type, an unknown id, an unknown option key or an invalid hex is refused (returns false, nothing changes, no throw). Colors are stored normalized. `reset(id?)` returns one knob (or all) to its default. `subscribe(fn)` calls back on every real change only, not on a refused set or a set to the same value, and returns an unsubscribe. `isDefault()` is true when nothing differs.
- TK-5 `exportValues(spec, values, format)`: `json` (stable knob order, `{ id: value }`, only values, 2-space indent), `css` (`:root { --id: value; }`, numbers with their `unit` when given, toggles as `1`/`0`, colors uppercase), `tokens` (JSON with `{ id: { value, type } }`). Same input gives byte-identical output. No labels, no free text from the spec appear in `json` or `css`.
- TK-6 `describeTuning(spec)` returns plain JSON an agent can read (ids, kinds, ranges, defaults, labels) and `applyValues(store, json)` sets many values at once from an exported `json`, returning the ids it refused.

## Parts (PR B and C, React Native, built on /native, accessible by default)

1. TK-10 `OptionTabs` (A, B, C...): one labelled button per option, one selected, 48 pt (theme `minTarget`), spoken as a tab group; built on `Tabs` or `ButtonGroup`.
2. TK-11 `LiveSlider`: label, the number always visible with its unit, `Slider` underneath, a Reset button that returns to the default and is disabled when already there; the slider's spoken value includes the unit.
3. TK-12 `AppearanceSwitch`: Light, Dark, Same as my phone; selected word shown, never colour alone.
4. TK-13 `ColorField`: hex text box, optional swatches, Copy; invalid hex shows a plain message and never changes the value; Copy goes through an injected `onCopy(text)` (default uses `navigator.clipboard` on web and does nothing silently elsewhere, reported through `onCopied(ok)`).
5. TK-14 `RoleMapper`: each role (page, fields, words, accent) maps to a colour; shows the readability check for each pair with a word (Pass or Too faint) and the ratio; changing a colour updates in place.
6. TK-15 `ViewerSwitch`: who is looking, from a list the product passes in (id, label, easyView?); picking one reports the id and its Easy view default.
7. TK-16 `EasyViewSwitch`: a labelled `Switch` that reports on or off. Easy view stays an opt-in preset (Chase, Dec 1): this part only toggles it in a tester, it does not ship it as a base default.
8. TK-17 `ResetExport`: Reset all, Copy as CSS, Copy as JSON; shows "Copied" or "Couldn't copy" in words.
9. TK-18 `PhoneFrame`: a 390 wide frame (width an option) that holds children, with an accessible name; not a button, no tap behaviour.
10. TK-19 `TuningPanel`: assembles any spec into the right control per knob kind from one store, with `ResetExport` at the bottom; a new tester is a spec, not new code.

## PRs, in order (one small PR each, merge on green)

- PR A: core TK-1..TK-6, docs page, this spec. Pure tests with inputs above plus edge cases (float steps, clamp at both ends, duplicate ids, same-value set, refused value keeps subscribers quiet).
- PR B: parts 1, 2, 3, 7 (thin wrappers), stories, docs.
- PR C: parts 4, 5, 6, 8, 9 and `TuningPanel`, stories, one "design tester" story built only from a spec.
- PR D: `RangeSlider` from Role Radar #13.
- Later: swatch theme row, save bar, label and 48 pt checks of `ButtonGroup`/`Select` against Hearth's filter rows.

## Stop rule and privacy

No engine, no Python, no network. Exports hold only the chosen values. The kit never reads photos, names or any app data; testers are fed made-up content by the caller. Easy view stays Hearth's opt-in. Not scoped here: the "ready-to-use engine" idea (separate package, Chase's later call).

## PR B API (TK-10, TK-11, TK-12, TK-16, TK-20)

All in `src/tuning/parts.tsx`, exported from `src/tuning/index.ts`, built only on the public `../native` entry. Each part is controlled (value in, change out) and has a `testID` prop.
- `OptionTabs({ label, options: {key,label}[], value, onChange, testID })`: a `ButtonGroup` named `label`; selected key shown; empty `options` renders nothing.
- `AppearanceSwitch({ value: 'light'|'dark'|'system', onChange, label = 'Appearance', words? })`: `ButtonGroup` with the words Light, Dark, Same as my phone (`words` overrides each); onChange gets the key.
- `LiveSlider({ label, value, onChange, min, max, step = 1, unit = '', defaultValue, testID })`: visible text `"<label>: <value><unit>"` always shown, a `Slider` whose spoken value is `"<value><unit>"`, and a Reset button (spoken "Reset <label>") that calls `onChange(defaultValue)`, disabled when `value === defaultValue`. Button reaches `theme.minTarget`.
- `EasyViewSwitch({ value, onValueChange, label = 'Easy view', testID })`: a `Switch`; it never turns Easy view on by itself.
- `useTuning(store)` and `useTuningValue(store, id)`: `useSyncExternalStore` bindings; the value updates after `store.set`, a refused set causes no re-render.
Acceptance: each part passes the repo's `eachTheme` label, scalable text and target helpers (`src/native/__tests__/modes.ts`) in light and dark; LiveSlider reset disabled at default and enabled after a change; a Light/Dark choice and an Easy view toggle report exactly one change per press.

## PR C API (TK-13, TK-14, TK-15, TK-17, TK-18, TK-19)

In `src/tuning/parts2.tsx`, exported from `src/tuning/index.ts`, built on `../native` and the PR B parts. Controlled, each with a `testID`.
- `ColorField({ label, value, onChange, swatches?: string[], onCopy?, onCopied?, testID })`: a text field named `label` showing the hex; typing a valid hex (`normalizeHex`) calls `onChange(normalized)` once, an invalid one shows "Not a colour like #1A2B3C" and never calls onChange; one swatch button per swatch (spoken "Use <hex>"); a Copy button (spoken "Copy <label>") calls `onCopy(value)` (default `navigator.clipboard.writeText` on web, else reports false) then `onCopied(ok)`.
- `RoleMapper({ roles: {id,label,need,against}[], colors: Record<id,hex>, onChange(id,hex), onCopy?, testID })`: one `ColorField` per role; under each, a word line "Pass 7.4:1" or "Too faint 3.1:1 (needs 4.5:1)" from `checkReadability(color, colors[against], need)`; the line updates after a change; a role whose `against` colour is missing shows "Pick <against> first" and no ratio.
- `ViewerSwitch({ label = 'Who is looking', viewers: {id,label,easyView?}[], value, onChange(id, easyView), testID })`: `OptionTabs` over viewers; onChange reports the id and that viewer's `easyView` (false when absent).
- `ResetExport({ onReset, onCopyCss, onCopyJson, onCopy?, testID })`: buttons "Reset all", "Copy as CSS", "Copy as JSON"; after a copy shows "Copied" or "Couldn't copy" as text (not colour alone) from the boolean `onCopy` returns, and `onCopyCss`/`onCopyJson` return the text to copy.
- `PhoneFrame({ width = 390, label = 'Phone preview', children, testID })`: a non-interactive View of that width with `accessibilityLabel` `label`, role none/`summary`; children rendered inside.
- `TuningPanel({ spec, store, swatches?, roles?, onCopy?, testID })`: one control per knob kind (option -> OptionTabs, number -> LiveSlider with the knob's min/max/step/unit/default, toggle -> EasyViewSwitch-style Switch labelled by the knob, color -> ColorField, appearance -> AppearanceSwitch, viewer -> ViewerSwitch), all bound with `useTuning`, then `ResetExport` wired to `store.reset()` and `exportValues(spec, store.get(), 'css' | 'json')`. A spec with every knob kind renders with no error and every control changes the store exactly once per action.
Acceptance: same 40-set theme matrix, label, scalable text and target checks as PR B; ColorField invalid input never changes the store; RoleMapper flips Pass to Too faint when a colour is changed to one that fails; no network, `navigator` absent is safe.

## PR D: RangeSlider (from Role Radar #13, TK-30..TK-36)

`RangeSlider` in `src/native/components/RangeSlider.tsx`, exported from `/native`, the two-handle sibling of `Slider` (Role Radar's pay range). Props: `label`, `low`, `high`, `onChange(low, high)`, `min`, `max`, `step = 1`, `minGap = step`, `format?: (n) => string` (units are a parameter: `$40K`, `12 px`), `disabled`, `testID`.
- TK-30 Renders two handles, each `accessibilityRole="adjustable"` named `<label>, lowest` and `<label>, highest`, with spoken values from `format`; visible text `"<format(low)> to <format(high)>"`.
- TK-31 Keyboard and screen reader: arrows and increment/decrement move a handle by `step`; PageUp/PageDown by 10 steps; Home/End go to its limit; the low handle never passes `high - minGap` and the high handle never goes below `low + minGap`; values clamp to `[min, max]` and snap to the step grid from `min` (float noise removed).
- TK-32 Drag moves the nearer handle; handles keep `minGap` apart; `onChange` fires only when a value really changes.
- TK-33 Invalid props are safe: `low > high` is swapped, values outside range clamp, `max <= min` renders both handles disabled and never calls `onChange`.
- TK-34 `disabled` blocks every change. 44 pt handle touch area (theme `minTarget`), label visible, text scales, 40-set theme matrix label and contrast checks.
- TK-35 Story (Light, Dark) and `docs/components/RangeSlider.md`; llms.txt and AGENT.md regenerate clean.
- TK-36 Exported as a tuning `number-range` knob later, not in this PR.
