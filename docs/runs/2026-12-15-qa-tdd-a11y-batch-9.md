# qa-tdd run: SPEC-SITE-A11Y-NOTES batch 9 citation check

Branch claude/site-a11y-notes-batch-9 (#173), HEAD fba1397; start commit d809bf95a33b6babc93f4148cbac8f9bf54c5f5c (merge-base with claude/site-a11y-notes); diff reviewed d809bf9..fba1397 (StatusAction, StepScale, Stepper, StickySectionList, SwipeableRow, Switch, Tabs, Textarea).

## Runs
- `node --test scripts/tests/site-a11y-notes.test.mjs` x3 (qa-run3): 41/0 41/0 41/0, green. 102 tests, 61 skipped (remaining pending-doc A11Y-4 cases plus the A11Y-6 browser suite: no Chromium, known PR 165 QA-R2, not re-filed).
- `node --test scripts/tests/site-a11y-notes-post.test.mjs` x3 (qa-run3): 23/0 23/0 23/0, green.
- Web probe (not in the repo; scratch bundle in /tmp/qa9): the batch's components rendered with react-native-web 0.21.4 in jsdom under ThemeProvider os="web", reading the DOM and computed styles. Contrast probe over all 40 palettes (10 themes x light/dark x high contrast on/off).
- No test files written or committed: the caller limited this run to the run log. Every finding below has no failing test in the repo yet; each is owed one before its fix.

## Citation review
Each WCAG 2.2, HIG and Material 3 item was read against the doc's Accessibility prose and the source in src/native/components. All names are on the allowed lists and are real WCAG 2.2 criteria (2.4.10 Section Headings is Level AAA, and that is a fair citation). The props bullets are unchanged in this batch; the only rewritten prose is SwipeableRow's new web focus sentence.
- StatusAction: all backed (160 pt minimum, Enter and Space on the web press it once (probed), outline ring offset 2 on the page at 3:1, label is the name).
- StepScale: 1.4.1, 2.1.1, 2.5.8, 4.1.2 are backed in live mode; see QA-R11 (focus) and QA-R13 (readOnly).
- Stepper: 1.4.11 holds (upcoming edge at least 3.04:1 against the page in every palette); 1.4.4, 2.5.8 backed; HIG "Page controls" is a fair nearest page; see QA-R14.
- StickySectionList: 1.3.1 header roles, 1.4.3, 1.4.4, 2.4.10 backed; see QA-R15.
- SwipeableRow: 2.4.7 and the new focus-ring sentence are NOT backed for revealed buttons (QA-R8); `expanded` is not exposed on the web (QA-R12).
- Switch: 1.4.11, 2.5.3, 2.5.8 backed; 4.1.2 and keyboard use on the web fail (QA-R9).
- Tabs: all cited items backed; uncited 2.4.7 fails in the segmented variant (QA-R10).
- Textarea: all backed (Field gives label, alert and aria-invalid; polite live region plus iOS announce; height uses fontScale once).

## Findings
QA-R8 | P1 | src/native/components/SwipeableRow.tsx ActionButton; docs/components/SwipeableRow.md | the new sentence "revealed buttons take keyboard focus and show a focus ring" and the 2.4.7 citation are unsupported: ActionButton uses useWebFocusRing(focused) (extras.focusRing), which equals c.accent in all 40 palettes, so on an accent action the focused border is the same colour as its fill (1.00:1, probed: transparent to rgb(173,55,29) on a rgb(173,55,29) fill, no visible change); on a danger action it drops to 1.00:1 where danger matches accent. Needs focusRingOnAccent. CS2-13 only tests the More button | none
QA-R9 | P1 | src/native/components/Switch.tsx on the web; docs/components/Switch.md 4.1.2 | (a) Space on the focused switch does nothing: react-native-web's PressResponder takes Space only on button roles, and role=switch gets Enter only (probed: Space 0 calls, Enter 1); (b) react-native-web's Switch renders a second focusable input role=switch inside the aria-hidden wrapper, so Tab stops twice, and the second stop is hidden from screen readers yet still toggles by click bubbling (probed) | none
QA-R10 | P1 | src/native/components/Tabs.tsx segmented variant on the web | the focused active tab's outline is extras.focusRing (= accent) inset on the accent fill, so it is invisible (probed: outline rgb(173,55,29) on bg rgb(173,55,29)); only the active tab is a tab stop and arrows select and focus, so focus is never visible in a segmented strip. 2.4.7 is not cited, but the gap is real | none
QA-R11 | P1 | src/native/components/StepScale.tsx on the web | the selected row, which is the only tab stop once a value is set and where the arrow keys move focus, looks the same focused and unfocused (probed: 2 px rgb(173,55,29) border both ways, same fill). 2.4.7 is not cited, but the gap is real | none
QA-R12 | P2 | src/native/components/SwipeableRow.tsx More button; docs/components/SwipeableRow.md | the prose claims an `expanded` state, but react-native-web 0.21 drops accessibilityState, so the web More button has no aria-expanded before or after it opens (probed). The same accessibilityState-only states are missing on the web for StatusAction busy, Switch busy and Tabs disabled | none
QA-R13 | P2 | src/native/components/StepScale.tsx readOnly | readOnly rows are plain accessible Views with accessibilityState selected and no radio role inside a radiogroup, while the prose says each row is a radio with a checked state; 1.3.1 and 4.1.2 hold only in live and disabled modes | none
QA-R14 | P2 | src/native/components/Stepper.tsx with onStepPress | finished steps become role=button direct children of role=list with no listitem, which contradicts "each step a list item" and breaks the ARIA list's required children on the web (1.3.1) | none
QA-R15 | P2 | src/native/components/StickySectionList.tsx | role list on a SectionList whose rows and headers are not listitems (the ARIA list's required children on the web, 1.3.1); the prose claims only "role list" | none

Boundaries: no number or date inputs were changed in this batch; Tabs badge (0, negative, NaN, over 99) and Textarea limits were read against source but not newly tested; not covered: other side of a time zone (n/a).

## Guards and notes
- agent-guard kill: ok (no off files).
- agent-guard only-tests --base d809bf9: trips on the batch's own doc and HANDOFF commits (252775e, fba1397), which are the engineer's and in scope for a docs batch; this run committed nothing and changed only this run log.
- qa-cycle ideas: "No ideas yet". No miss logged (would write outside the run log).
- Suggested miss pattern for Chase: web-only a11y claims are proven in the RN test renderer, which never runs react-native-web's DOM mapping (accessibilityState dropped, PressResponder key rules, Switch's hidden input).

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: batch 9 citation check for SPEC-SITE-A11Y-NOTES on claude/site-a11y-notes-batch-9 (#173), diff d809bf9..fba1397
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked a11y standards, focus ring on accent, switch web keys, list children, StepScale readOnly; only PR 165 QA-R2 (no Chromium) overlaps
tool: Bash | ok | qa-run3 site-a11y-notes 41/0 x3, site-a11y-notes-post 23/0 x3
tool: Bash | ok | react-native-web jsdom probe and 40-palette contrast probe in /tmp/qa9
tool: agent-guard | failed | only-tests trips on the batch's own doc commits; no commits by this run
verdict: green
findings: 8
p0: 0
artifact: docs/runs/2026-12-15-qa-tdd-a11y-batch-9.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
