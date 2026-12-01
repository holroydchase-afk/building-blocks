# qa-tdd run, 2026-12-01: Tabs and Modal (batch P4), green 3x

Red first (commit 184bbda, [qa:pre]): the components and the focus helper module did not exist. Green after the build, then two ux-reviewer P1 findings went red (4011ffc) and green (139a813). One test bug was fixed in its own commit (20fe924): the ring-colour test nested a ThemeProvider that reset the theme under test. Two tests were adjusted in the build step for design reasons: the body words in the Modal test use Txt (a bare Text has no colour to measure), and the backdrop press is a responder release, because a Pressable backdrop is counted as an unlabelled target by the shared helper.

Not covered by an automated test (needs a browser or a phone): real DOM focus trapping with Tab (only the pure `nextTabIndex` and the key handler are covered), focus return on a real browser, the screen reader focus call on a phone, right-to-left arrow order.

QA-R1 | P2 | Modal web focus trap | the Tab handler queries the DOM for focusable controls; unit tests cover the index maths and the helpers against a stand-in document, not a real browser | none
QA-R2 | P2 | Tabs right-to-left | arrow direction flips with I18nManager.isRTL; not tested | none

```qa
verdict: green
suite: typecheck | npm run typecheck | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
suite: jest | npx jest | 4530/0 4530/0 4530/0
QA-R1 | P2 | Modal web focus trap | Tab trap only unit-tested with a stand-in document | none
QA-R2 | P2 | Tabs right-to-left | arrow order under isRTL not tested | none
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: green 3x run for Tabs and Modal (batch P4, HEAD 139a813)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-run3 jest 4530/0 x3; typecheck and lint 3x clean
verdict: green
findings: 2
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-tabs-modal-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
