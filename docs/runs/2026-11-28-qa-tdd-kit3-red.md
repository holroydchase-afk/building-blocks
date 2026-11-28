# qa-tdd pre-build run, kit gaps batch 3 (image mosaic)

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for ImageTile and Mosaic moved from Hearth (CL-70..CL-72)
tool: agent-guard | ok | kill
tool: agent-memory | ok | mosaic image tile (checked for earlier findings)
tool: Bash | ok | ran the three new suites red (102 failed, no collateral in the other 51 suites)
verdict: red
findings: 3
p0: 0
artifact: src/native/__tests__/mosaic.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```

Red: all failures are "mosaicShape / mosaicTiles / clampAspect / ImageTile / Mosaic is not a function" plus CL-2 public names. 

Files: src/native/__tests__/mosaic.test.ts (CL-70 maths), src/native/__tests__/imageMosaic.test.tsx (CL-70 wording, CL-71, CL-72), tests/contract.test.ts (COMPONENTS), story files and docs skeletons, CL-70..CL-72 in SPEC-NATIVE-LAYER.md.

Boundaries covered for counts: 0, 1, 2, 3, 4, 5, 100, MAX_SAFE_INTEGER, -1, -100, NaN, 0.5, 2.5, 4.9. Aspect: missing, zero, NaN, exactly 0.8 and 1.5, just over and under. Not covered: Infinity counts, negative or Infinity sizes, a time zone (not applicable), no-network (not applicable).

QA-R1 | P2 | clampAspect | spec silent on negative or Infinity width/height (Hearth's source gives -1/-1 = 1 and Infinity clamps to 1.5) | none
QA-R2 | P2 | Mosaic | spec silent on how compact maps to ImageTile and on a labelFor that throws or returns an empty string (an unnamed button) | none
QA-R3 | P2 | Mosaic | spec silent on RTL order and on laptop-width layout; no test | none
