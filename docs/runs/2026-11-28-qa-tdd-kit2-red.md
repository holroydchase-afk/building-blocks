# qa-tdd run notes: kit gaps batch 2, red (2026-11-28, branch claude/kit-gaps-2)

Pre-build failing tests for Badge, ListRow, Row, Stack and ScreenHeader (CL-55..CL-59). No component code written.
Memory: `node scripts/agent-memory.mjs --agent qa-tdd badge row header reduce motion` found one related note (Reduce Motion untested on AddCard, now covered for ScreenHeader). The prompt says `tools/`; this repo keeps the scripts in `scripts/`.

## Written
- `src/native/__tests__/kitGaps2.test.tsx`: 150 tests. Badge counts 0, 1, 99, 100, 101, 1e6, MAX_SAFE_INTEGER, -1, -100, NaN; dot; empty label; tones and contrast in every theme x dark x high contrast; Easy view 17+; 200% text; no default English. ListRow button vs plain, label order and skipped parts, 48/60 pt, wrap of a very long word, empty title, chevron, leading icon or node, selected (spoken and visible), RTL-safe style, contrast. Row and Stack every SPACE key, defaults, align/justify/wrap, no role, no children. ScreenHeader level-1 header in both states, TYPE sizes standard and Easy, 44 min, solid bg in dark/high contrast, Hebrew and Arabic text, Reduce Motion on (no Animated.timing or spring, state applied at once) and off (timing runs), contrast.
- `tests/contract.test.ts` COMPONENTS now lists the five names; skeleton docs (`docs/components/*.md`) and stories (`src/native/stories/*.stories.tsx`) exist so only the real gaps are red.
- CL-55..CL-59 in `docs/product/SPEC-NATIVE-LAYER.md`.

## Red result
kitGaps2: 0 passed, 150 failed, 3 runs (qa-run3), all `Element type is invalid ... got: undefined` (components not exported yet). contract.test.ts: 1 failed (CL-2 public names missing), 52 passed. eslint clean on the new files.

## Not covered / spec gaps
- Badge: `count` fractional (2.5) and Infinity are unspecified. Label empty with a count is only checked loosely (either hidden or named).
- ListRow: default of `chevron` unspecified (MenuRow always shows it). No test on default.
- ScreenHeader: subtitle while folded unspecified; scroll-linked animation on a real device is a manual case.
- Row/Stack: invalid gap key at runtime unspecified.
- Real RTL (I18nManager) and a real screen reader need a device; tests check the style and role contracts only.

## Guards
- kill: ok. only-tests --base 50e1d92: tripped on the skeleton docs, stories and CL lines, which the task explicitly asked for (no product code touched).

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for Badge, ListRow, Row, Stack, ScreenHeader (CL-55..CL-59)
tool: agent-memory | ok | badge row header reduce motion
tool: agent-guard | ok | kill qa-tdd
tool: agent-guard | failed | only-tests tripped on requested docs and story skeletons
tool: Bash | ok | qa-run3 kitGaps2 3x red
verdict: red
findings: 3
p0: 0
artifact: src/native/__tests__/kitGaps2.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
