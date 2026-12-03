# qa-tdd red record: SPEC-COMPOUND-FIELDS (M2.1), 2026-12-03

Start commit 8b29fc645f696176782e80ce7d07258b1d849e24 (branch local-compound-fields). Tests only; nothing committed, no existing file edited.

Files: `src/native/__tests__/inputGroup.test.tsx` (CF-1..6, 26, 23/24/27 part), `buttonGroup.test.tsx` (CF-7..12, 23/24/27 part), `combobox.test.tsx` (CF-13..22, 25 stub, 26 sheet, 23/24/27 part).

## Red result
`npx jest src/native/__tests__/inputGroup src/native/__tests__/buttonGroup src/native/__tests__/combobox`: 3 suites failed, 151 tests failed.
- inputGroup and buttonGroup: "Element type is invalid ... got: undefined" (InputGroup / ButtonGroup not exported from `..`) for every render test (145 incl. 40-set matrices); index/story/docs checks fail on `toHaveLength(1)` (no index line) and ENOENT (no story, no docs page). Right reason: components missing.
- combobox: suite fails to run, `Cannot find module '../components/Combobox'` (also needs `COMBOBOX_MAX_ROWS`). Its tests are not enumerated until the file exists; expect red-by-assertion after that if the contract differs.
- No typo-class failures seen. Typecheck is red too until the components exist (expected).

## Coverage
CF-1..CF-24, CF-26, CF-27 automated. CF-25 manual: `it.todo` stub in combobox.test.tsx (needs a real iPhone with VoiceOver and an Android phone with TalkBack; owed).
Boundaries covered: 0 items, 0 and 1 and 100/101/120 options, value matching nothing, all disabled, no onChange/onPress, empty/blank/regex-like queries, RTL, 200% text, 360x640, 768 width edge. Not covered: time zones and numbers (n/a), real focus movement (jest cannot), real layout overflow (flex props proxied).

## ASSUMED (spec silent; engineer must match or tell qa-tdd)
Ids below use `id` = testID (defaults 'input-group', 'button-group', 'combobox').
- InputGroup: input `id`; box `id-box`; addons `id-start` / `id-end` (the pressable for a button addon); dividers `id-divider-start` / `id-divider-end` (1 pt wide View, hidden from a11y, only when that addon exists); order in box: start, divider, input, divider, end. Input accessibilityLabel = label, accessibilityHint = text addons joined by space (none when no text addon). Icon addon hidden (accessibilityElementsHidden or importantForAccessibility no-hide-descendants). Web ring = box borderWidth >= 2 and borderColor theme.c.accent while input focused; input has no accent border; focused button addon has its own. Box: flexDirection 'row', no wrap, minHeight >= minTarget, no physical left/right style keys anywhere (RTL via logical/flex only); input flex 1, minWidth 0; addons and input have no own border (one edge on box).
- ButtonGroup: group `id` (accessibilityLabel label, role radiogroup with value else group); items `id-item-<key>` (role radio or button, label, state { selected, disabled }, minHeight >= minTarget, no fixed height/maxHeight, opacity 1 when disabled). Selected = different backgroundColor AND different label fontWeight. Web: tabIndex 0 on one active item (selected, else first enabled), -1 others; 'focus' event makes an item active; onKeyDown (on item or group, bubbles) ArrowLeft/Right wrap and skip disabled, select in toggle mode (onChange), only move in actions mode, swap in RTL (I18nManager.isRTL), Home/End; preventDefault called.
- Combobox: field `id` is a TextInput (role combobox, accessibilityState.expanded, label = label, aria-invalid with error, `value` = query while editing else chosen label, '' if value not in options); web list `id-list` (role listbox), phone sheet `id-sheet` with `id-search` input and Close; rows `id-option-<value>` with nativeID same, web role 'option' + aria-selected, phone accessibilityRole 'radio' (as Select); live region `id-count` (polite, text = resultsLabel(n) or emptyText); `aria-activedescendant` on the field = active row nativeID. Web opening: changeText, ArrowDown, ArrowUp (focus alone does NOT open). Active row starts at first enabled row and resets to it when options or query change. Enter with list closed picks nothing. Phone opens on press of the field. focusNode is never called with target 'option' (focus stays in input). Phone sheet maxHeight 88% is accepted (<= 90%).
- Index: lines sorted by first export name (existing convention), prop types `InputGroupProps`, `ButtonGroupProps`, `ComboboxProps` + `ComboboxOption`. package.json `dependencies` pinned in CF-23 test to today's five.

## Spec ambiguities / QA-R findings
- QA-R1 | P2 | SPEC CF-16 | "ArrowDown, ArrowDown, Enter picks the second row" is only consistent if the first ArrowDown opens the list on row 1 (Red) and the second lands on Green; if focus opened the list it would land on Blue (Gold disabled). Test pins "ArrowDown opens". Spec should say so.
- QA-R2 | P2 | SPEC CF-6 | "start addon is on the right" cannot be observed in jest (no layout); tested as logical-only styles plus unchanged DOM order. Needs a phone or browser check.
- QA-R3 | P2 | SPEC CF-22 | rows "role option" does not exist as an RN accessibilityRole; pinned web role option and phone radio (as Select). Confirm.
- QA-R4 | P2 | SPEC | silent on the Combobox field when nothing is chosen and the list is open on a phone (tap-to-open vs typing in the field itself), the 1-result grammar ("1 results" is what CF-15 literally requires; Select says "1 result"), and focus on blur while a row press is in flight. Tests follow CF-15 literally.
- QA-R5 | P2 | CF-23 | alphabetical-order check relies on the existing index being sorted; and package.json dependency pin will need updating if PR A legitimately changes dependencies.
