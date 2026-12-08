# qa-tdd, media layer PR 2 (Expo adapters), pre-build

QA-R1 | P1 | src/media/expo/expoManipulator.ts render | the seed never releases the native ref it renders (success or save error), only the loaded one is kept as handle | src/media/expo/__tests__/expoManipulator.test.ts
QA-R2 | P1 | src/media/expo/expoPoster.ts makePoster | on web it throws to the caller (seed has no Platform check or catch); CL-96 wants null | src/media/expo/__tests__/expoPoster.test.ts
QA-R3 | P2 | Manipulator interface (src/media/pipeline.ts) | no release hook for the image ref `load` returns, so it is held until garbage collected; spec CL-96 says refs are released but the interface cannot express it for the loaded one | none (needs a spec call)
QA-R4 | P2 | docs/product/SPEC-MEDIA-LAYER.md CL-95 | "never request EXIF unless asked" names no option: tests assume pickSome exif false and pickMany exif true, with no exif option | src/media/expo/__tests__/pick.test.ts
QA-R5 | P2 | spec CL-95 | pickSome/pickMany option shape ({ limit, videos?, imagesOnly? }) and the PickedAsset/PickResult names are inferred from the pick section; limit is required | src/media/expo/__tests__/pick.test.ts

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for the media layer PR 2, Expo adapters (CL-80, CL-81, CL-82, CL-95, CL-96)
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | media expo pick: no past finding covers the adapters
tool: Bash | ok | jest on the new tests with a throwaway port of the seed (removed): 72 of 76 passed, 4 red for QA-R1 and QA-R2
tool: agent-guard | ok | only-tests --base 822ec14
verdict: red
findings: 5
p0: 0
artifact: src/media/expo/__tests__/pick.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
