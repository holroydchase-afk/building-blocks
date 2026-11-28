# qa-tdd pre-fix run, ImageTile/Mosaic UX review (UX-R1..R7)

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for UX review findings UX-R1..R7 (CL-73..CL-78)
tool: agent-guard | ok | kill
tool: agent-guard | ok | only-tests
tool: agent-memory | ok | mosaic (earlier findings QA-R2/R3 of the kit3 red run reviewed)
tool: Bash | ok | ran imageMosaicReview.test.tsx red (17 failed, 7 passed guards)
verdict: red
findings: 2
p0: 0
artifact: src/native/__tests__/imageMosaicReview.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```

QA-R1 | P2 | Mosaic RTL | spec silent on tile order in right-to-left beyond a story; jest cannot check layout | none
QA-R2 | P2 | ImageTile chip | maxWidth fit in a 90 pt tile is checked by style only, no layout engine in jest; verify in Storybook | none
