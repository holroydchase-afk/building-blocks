# qa-tdd run: SPEC-SITE-A11Y-NOTES batch 7 check (#171)

Branch claude/site-a11y-notes-batch-7, HEAD e7f8041; start commit (merge-base with claude/site-a11y-notes) d809bf95a33b6babc93f4148cbac8f9bf54c5f5c. Diff reviewed d809bf9..e7f8041: 8 component docs (Popover, Progress, PullToRefresh, RangeBar, RangeSlider, Rating, Row, Screen), the pending line ("- Batch 7 landed.") and HANDOFF.

## Runs
- `node --test scripts/tests/site-a11y-notes.test.mjs` x3 (qa-run3): 41/0 41/0 41/0, green.
- `node --test scripts/tests/site-a11y-notes-post.test.mjs` x3 (qa-run3): 23/0 23/0 23/0, green.
- A11Y-6 / SITE-9 browser cases still not run (no Chromium); known, tracked on PR 165 as QA-R2, not re-filed.
- No new tests written: the brief allowed edits to this run log only. Number and date boundaries: not applicable (no input handling changed in this batch).

## Citation review
Each WCAG 2.2 item, HIG page and Material 3 name was read against the doc's Accessibility prose and the source in src/native (components/*.tsx; Row and Screen in kit.tsx; AnchoredLayer for the Popover Close).
Backed: Popover (1.4.3, 2.1.2 Escape/outside/Close, 2.4.3 focus in and back, 2.5.8 trigger and Close at minTarget, 4.1.2; HIG Popovers, M3 Bottom sheets for the phone sheet), Progress (1.4.11, 4.1.2), PullToRefresh (2.5.1 button alternative to the pull, 2.5.8, 4.1.2, 4.1.3 polite live region plus announce off Android), RangeBar (1.1.1, 1.4.1 ring vs ticks, 1.4.3, 1.4.4 end words shrink and wrap, 1.4.11), RangeSlider (1.4.11, 2.1.1 web keys, 2.5.7 tap moves the nearer handle, 2.5.8, 4.1.2), Rating (1.1.1, 1.4.1 fill plus outline, 1.4.11, 2.5.8), Row (1.3.2, 1.4.10 with wrap), Screen (1.4.10).
Props: no props bullet was rewritten in this batch; all eight Props sections were still compared with the TypeScript props (one gap, QA-R11).
Guards: kill ok; qa-cycle verify --base d809bf9 exit 0; only-tests --base d809bf9 trips on the builder's 10 doc files (this is a check run with no commits of mine; the working tree has only this run log). qa-cycle ideas: no ideas yet.

## Findings
QA-R8 | P2 | docs/components/Screen.md | cites 2.4.11 Focus Not Obscured and says the floating tab bar "never covers the content", but Screen only pads the end of the scroll content; AppTabBar floats over the screen's bottom edge and nothing sets scroll padding, so a control focused by keyboard and scrolled to the bottom of the viewport can sit behind the bar | none
QA-R9 | P2 | docs/components/Rating.md, src/native/components/Rating.tsx | 4.1.2 and 2.1.1 on the web: the interactive group's accessibilityRole "adjustable" maps to role="slider" in react-native-web; a slider's children are presentational and the group has no tabindex or arrow keys, so a screen reader on the docs site may not reach the mark buttons or operate the slider; prose does not say what web exposes; needs a browser check | none
QA-R10 | P2 | docs/components/RangeBar.md | "Apple HIG: Accessibility" is a general page, not the closest counterpart the spec asks for; HIG Gauges is the real one but is not on HIG_PAGES (product call: add Gauges or drop the HIG line) | none
QA-R11 | P2 | docs/components/Rating.md Props | the `value` bullet lacks "(required)" while RatingProps.value is required; the page's API table is built from the doc bullets, so it shows `value` as optional; not changed by this batch | none

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: check batch 7 accessibility notes (A11Y-4), diff d809bf9..e7f8041, citations against prose and src/native
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked a11y notes standards citation (QA-R2 browser cases known, nothing on batch 7)
tool: qa-run3 | ok | site-a11y-notes 41/0 x3, site-a11y-notes-post 23/0 x3
tool: qa-cycle | ok | verify --base d809bf9 exit 0; ideas: none
tool: agent-guard | failed | only-tests --base d809bf9 trips on the builder's doc commits, none mine
tool: agent-guard | ok | cost
verdict: green
findings: 4
p0: 0
escalated: yes
escalation_reason: harness showed no token or cost count
```
