# qa-tdd run 2026-11-28 (media keys and media cache)

QA-R1 | P2 | src/media-cache/cache.ts keys() | valid JSON of the wrong shape ("null", "5", "[]") in the key store is not "start fresh": files are never kept and prune silently removes nothing | src/media-cache/__tests__/mediaCacheGaps.test.ts
QA-R2 | P1 | src/media-cache/cache.ts startVideo | an abandoned download whose write lands late removes the file a newer caller just wrote (same name), so the player gets a uri to a missing file | src/media-cache/__tests__/mediaCacheGaps.test.ts
QA-R3 | P2 | src/media-cache/cache.ts clearDisk | resolves before videoFiles.clear() finishes, so sign-out can report done while decrypted video files remain | src/media-cache/__tests__/mediaCacheGaps.test.ts
QA-R4 | P2 | src/crypto/__tests__/aesGcm.test.ts | test titles swap the criteria: the NIST vector is MK-1 and provider choice is MK-2 in the spec, the file labels them the other way round | none
QA-R5 | P2 | src/media-cache/__tests__/diskCache.test.ts MC-5 | "no key written outside the keychain store" asserts on a memoryKV never passed to the cache, so it cannot fail | src/media-cache/__tests__/mediaCacheGaps.test.ts (stronger MC-5 test added)

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: run all suites 3x; check MK-1..6 and MC-1..16 tests for gaps
tool: agent-memory | ok | searched crypto media-cache, no prior findings
tool: agent-guard | ok | kill qa-tdd did not trip
tool: agent-guard | failed | only-tests lists the uncommitted engineer build files (src/crypto, src/media-cache, docs), not mine; I added only two test files
tool: Bash | ok | qa-run3 on typecheck, lint, jest
verdict: red
findings: 5
p0: 0
artifact: src/media-cache/__tests__/mediaCacheGaps.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
