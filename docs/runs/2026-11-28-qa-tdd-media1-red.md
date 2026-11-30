# qa-tdd pre-build run, media layer PR 1 (core and fixtures)

Failing tests written first for `src/media` (pure core) and `src/media/testing` (fixture builders), ported from the seed's tests and extended with the privacy matrix, hostile files and boundaries. No implementation: `src/media/*.ts` and `src/media/testing/*.ts` do not exist, so every suite fails to run (module not found). Start commit 68d0ff5.

## What was written
- `src/media/__tests__/`: errors (CL-83), policy (CL-84), clean (CL-85, CL-87: all ten field groups, one segment each, byte search of every secret, variants that keep a group, truncation of every prefix), cleanVideo (CL-86, CL-87), hostile (CL-88: 4 GB and 800 MB size fields, 10 000 nested boxes, 100 000 segments, loops in Exif, grayFromJpeg limits), pixels (CL-93), pipeline (CL-89, CL-90, CL-87 policy), prepare (CL-90, CL-91, CL-83 no echo and no logging, CL-101), preview, captureDate (CL-92 incl. future dates). Helpers: `helpers.ts`, `pictures.ts`. Real-file fixtures `fixtures/iphone-like.mov` and `android-like.mp4` copied from the seed with a neutral README.
- `src/media/testing/__tests__/fixtures.test.ts`: the fixtures' own tests (CL-94).
- `tests/media-contract.test.ts`: CL-80 exports, CL-81 jpeg-js, CL-82 no Expo import (static scan and a jest run with the packages unresolvable), CL-83 no logging, CL-97 words and headers, CL-98 no network, CL-99 docs, CL-100 NOTICE and HANDOFF, todo lines for CL-95, CL-96 and the Expo peers of CL-81 (PR 2).
- `docs/media/*.md`: eleven skeleton pages with TODO (CL-99 fails while a TODO is left). `docs/product/SPEC-MEDIA-LAYER.md`: PR split changed (fixtures in PR 1), CL-87 and CL-89 sharpened, CL-101 and CL-102 added.
- `package.json`: `jpeg-js` 0.4.4 added with `--save-exact` (no install scripts). The `./media` and `./media/testing` exports are NOT added: that is the engineer's step and CL-80 is red until then.

## Red result
`npx jest --ci src/media tests/media-contract.test.ts`: 12 suites failed to run, 0 tests collected ("Cannot find module" for errors, policy, clean, cleanVideo, pixels, pipeline, prepare, preview, captureDate, testing, index). Strict typecheck of the new files has only missing-module errors.

## Proof the tests can pass
To catch test bugs (not committed, in the scratchpad): a thin port of the seed's sources with `ApiError` swapped for `MediaError` and the fixtures copied, then the same tests. Result: 271 passed, 23 failed (plus the docs, exports and NOTICE checks, which need real files). Strict `tsc` clean. Every one of the 23 is a gap the seed has, or a name in the fixtures, not a test bug: QA-R2 to QA-R7 and the fixtures' real names. Hostile inputs ran inside the 2 s bound on the seed's code.

## Boundaries
Covered: image and video durations 0, 1, 59 999, 60 000, 60 001, null, undefined, NaN, Infinity, negative; decoder sizes 0, negative, NaN, Infinity, 1 x 1, 1 x 100 000; fitLongEdge at the limit and one over; the 6 and 7 bit near-duplicate line; dark line at 14.9 and 15.3 percent; empty and 1-pixel pictures; capture dates: first and last second of a day, a leap day, impossible dates, year 1899, offsets +14:00, +14:01, +15:00, no colon, creation time 0, negative, NaN, Infinity, string, one day ahead and one millisecond more, New York, Los Angeles, Tokyo and UTC, the spring and autumn clock change.
Not covered: the 64 MB memory limit of grayFromJpeg, a picture of exactly 2 MP, southern-hemisphere and half-hour zones other than +0530, a real 800 MB buffer (the size is only claimed), the Expo adapters (PR 2), a Storybook build.

## Cannot run here
Nothing blocked. CL-81 (peers), CL-95, CL-96 are labelled todo until PR 2 creates `src/media/expo`.

## Memory
`node scripts/agent-memory.mjs --agent qa-tdd media clean video jpeg` found no earlier finding.

## Findings
QA-R1 | P1 | package.json jpeg-js | the brief says check it is MIT: jpeg-js 0.4.4 is BSD-3-Clause (Eugene Ware), no install scripts; permissive, but NOTICE must carry it and Chase should know the standing MIT rule is for this repo's own code | tests/media-contract.test.ts
QA-R2 | P1 | prepareItem, processImage, processPoster, processVideo, makePreviewBytes | what readBytes, the manipulator or the placeholder throws is passed on as is; a file-system or frame-grabber message can hold the uri, so a caller that reports errors leaks it (CL-83 says no message contains a uri; spec was silent on dependency errors) | src/media/__tests__/prepare.test.ts
QA-R3 | P2 | processImage, fitLongEdge | a decoder that reports 0, negative, NaN or Infinity sizes gets render called with 0 or NaN sizes and returns a 0 x 0 image | src/media/__tests__/pipeline.test.ts
QA-R4 | P2 | pipeline thumbnail | the last resort (160 px) is never checked, so an encoder that cannot get under 48 000 bytes returns an oversize thumbnail | src/media/__tests__/pipeline.test.ts
QA-R5 | P2 | cleanImage | a JPEG that is only the start and end markers is accepted and returned as a 4-byte image (nothing private, but nothing viewable) | src/media/__tests__/clean.test.ts
QA-R6 | P2 | checkVideo | a negative duration passes (the check is only not-over-60 s); the spec names null, NaN and over the limit | src/media/__tests__/pipeline.test.ts
QA-R7 | P2 | processPoster | does not refuse an unsupported policy (processImage does); the spec names only processImage | src/media/__tests__/pipeline.test.ts
QA-R8 | P2 | SPEC-MEDIA-LAYER CL-87 | said trailing garbage makes cleanImage throw; the seed cuts bytes after the end marker off (safer, keeps MPF files working). Tests follow the seed; spec text changed | none
QA-R9 | P2 | brief vs spec | the brief lists videoAbort, videoAbortPrivacy and videoPosterPlaceholder tests, but they test MediaCache and the bundled bytes, which the spec leaves in the product; not ported, replaced by a no-bytes-in-the-library test | none
QA-R10 | P2 | hostile.test.ts | grayFromJpeg's 64 MB limit and an image of exactly 2 MP are not exercised | src/media/__tests__/hostile.test.ts
QA-R11 | P2 | MEDIA_POLICY | the jest-expo preset compiles modules in sloppy mode, so a write to the frozen policy fails silently for such callers; CL-84's throw holds for strict callers only (test file declares use strict) | src/media/__tests__/policy.test.ts
QA-R12 | P2 | src/media/testing/index.ts | jpeg.ts and mp4.ts both export contains, so a plain `export *` of both is ambiguous; the entry must export one | src/media/testing/__tests__/fixtures.test.ts

```qa
verdict: red
red: 12 suites fail to run (Cannot find module for src/media core and src/media/testing; no implementation exists yet), 0 tests collected
suite: jest-media | npx jest --ci src/media tests/media-contract.test.ts | 0/12
QA-R1 | P1 | package.json jpeg-js | jpeg-js 0.4.4 is BSD-3-Clause not MIT; NOTICE must carry it | tests/media-contract.test.ts
QA-R2 | P1 | prepareItem, processImage, processPoster, processVideo, makePreviewBytes | errors thrown by readBytes, manipulator or placeholder are passed on and can hold the uri | src/media/__tests__/prepare.test.ts
QA-R3 | P2 | processImage, fitLongEdge | zero, negative, NaN or Infinity decoder sizes reach render and give a 0 x 0 image | src/media/__tests__/pipeline.test.ts
QA-R4 | P2 | pipeline thumbnail | last-resort 160 px thumbnail is not checked against the hard cap | src/media/__tests__/pipeline.test.ts
QA-R5 | P2 | cleanImage | start and end markers only is accepted as an image | src/media/__tests__/clean.test.ts
QA-R6 | P2 | checkVideo | negative duration passes | src/media/__tests__/pipeline.test.ts
QA-R7 | P2 | processPoster | unsupported policy not refused | src/media/__tests__/pipeline.test.ts
QA-R8 | P2 | SPEC-MEDIA-LAYER CL-87 | trailing garbage wording contradicted the cleaner; spec updated | none
QA-R9 | P2 | brief vs spec | videoAbort, videoAbortPrivacy, videoPosterPlaceholder tests belong to MediaCache and bundled bytes that stay in the product | none
QA-R10 | P2 | hostile.test.ts | grayFromJpeg 64 MB limit and exactly 2 MP not exercised | src/media/__tests__/hostile.test.ts
QA-R11 | P2 | MEDIA_POLICY | sloppy-mode callers see the frozen object ignore writes silently | src/media/__tests__/policy.test.ts
QA-R12 | P2 | src/media/testing/index.ts | contains exported by both fixture files; the entry must pick one | src/media/testing/__tests__/fixtures.test.ts
```

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for the media layer PR 1 (CL-80..CL-102), core and testing fixtures
tool: agent-guard | ok | kill
tool: agent-memory | ok | media clean video jpeg (no earlier findings)
tool: Bash | ok | ran the suites red once (12 suites failed to run) and a scratch port of the seed's code (271 passed, 23 failed, all gaps in the seed)
verdict: red
findings: 12
p0: 0
artifact: src/media/__tests__/clean.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
