# qa-tdd: docs site PR 6, failing tests for UXR-R1 and UXR-R2 (2026-12-04)

Red tests from `docs/runs/2026-12-04-ux-reviewer-site-pr6.md` AC-R1 and AC-R2, in `scripts/tests/site-toast-layout.test.mjs` (Playwright, skips labeled without it). Start commit ea66458; commits 80721a1 `[qa:red UXR-R1]`, 1ee7fdc `[qa:red UXR-R2]`.

Red run (`SITE_DIST=site-dist node --test scripts/tests/site-toast-layout.test.mjs`, build of ea66458): 2 pass, 6 fail.
- UXR-R1, 4 views (1440/390, light/dark): toast 107.6x98, want 280-420 wide (390: preview 358 - 32 = 326).
- UXR-R2, Toast at 1440 light and dark: preview 486 px tall, want 450 ("Show toast" at y 346, 33 px below the preview top).
- UXR-R2, Button at 1440 light and dark: pass (450 px, "Save changes" centred); kept as a guard.
- Test bug fixed before commit: Button's accessible name is "Save changes", not "Save".

QA-R11 | P1 | docs site Toast preview | toast 108x98, Close wrapped under Saved. (UXR-R1) | scripts/tests/site-toast-layout.test.mjs
QA-R12 | P2 | docs site Toast preview | preview 486 px, trigger at top, not centred (UXR-R2) | scripts/tests/site-toast-layout.test.mjs
QA-R13 | P2 | ux-reviewer AC-R2 | spec silent at 390 px, where both previews measure 470 px tall (min-height 450 plus padding); not tested | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: failing tests for docs site PR 6 ux-reviewer findings UXR-R1 and UXR-R2 (AC-R1, AC-R2)
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-memory | ok | toast preview: QA-R7 (toast above window) closed, no past finding on toast width or preview height
tool: Bash | ok | npm run build-site, then node --test site-toast-layout.test.mjs: 2 pass, 6 fail for the right reason
tool: agent-guard | ok | only-tests --base ea66458
verdict: red
findings: 3
p0: 0
artifact: scripts/tests/site-toast-layout.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
