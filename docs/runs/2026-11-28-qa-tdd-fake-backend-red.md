# qa-tdd run notes: fake backend pieces, red (2026-11-28, branch claude/project-thread-6n07xd)

Pre-build failing tests for four generic pieces (CL-42..CL-57, `docs/product/SPEC-FAKE-BACKEND.md`). No implementation or docs written.

Memory: `node scripts/agent-memory.mjs --agent qa-tdd fake store rate limit random code` found no earlier finding on these pieces. (The brief says `tools/`; this repo keeps the scripts in `scripts/`, as in the state run.)

## Review of the handover drafts (untrusted, DRAFT, UNREVIEWED)
Five drafts were taken from the handover folder as input (four test files; the sixth, the entry test, was new). Every test carried the wrong id (`CL-42.n` for everything); retagged to CL-42..CL-54. Problems found and fixed:
- fakeStore `CL-42.43` demanded that one function subscribed twice is two subscriptions. The product's own store uses a Set (one subscription) and the spec is silent, so the test over-constrained the build. Replaced by a version that passes under both readings.
- randomCode `CL-42.137` (uniformity by cycling bytes) only passes if the builder uses every drawn byte and discards none; a valid builder that draws a spare byte and drops it would fail. Replaced by an exhaustive per-byte check (every first byte 0..255 against `floor(256/n)*n`, for four alphabets).
- randomCode `CL-42.139` was vacuous: its own byte source threw after 10,000 calls, so "it threw" was true even for an endless loop. Now the source throws a `runaway` sentinel and the test fails if that sentinel escapes.
- rateLimit `CL-42.98` asserted `length <= 10000` after 10,000 records (always true); now asserts no throw and still limited. The prototype-pollution assertion in `CL-42.100` was convoluted; rewritten to check the map's prototype, `Object.prototype` keys, own-property storage and `constructor`.
- rateLimit `CL-42.110` required RangeError for `Infinity`; the spec lists only `max < 1`, `windowMs <= 0` and NaN. Moved out (QA-R3). Added missing-options and no-options-at-all (RangeError, not TypeError).
- Each draft also imported `../index`; moved to one entry test (CL-57) so a missing export fails one suite, not five.
- My own two test bugs found by running the tests against a throwaway reference build (a function whose `name` is read-only; a window-slide check that did not call `limited` before reading the map). Fixed. The reference build was deleted; nothing from it is in the repo.

## Added
- `fakesEntry.test.ts`: CL-55 (four files exist, no product words in them, no product words anywhere in `docs/app-kit`, SPDX + copyright, no network/telemetry/logging/timers/Math.random, relative imports only, dependency list unchanged); CL-56 (`docs/app-kit/fakes.md` exists with What it is for, Usage, Rules, Do and Don't headings, says not a security boundary / never shipped / chooseRuntime, names all eight exports, has a code block); CL-57 (the eight names exported and identical to the module values; each new module exports only its own names; entry source re-exports from the four files).
- CL-49 no product methods (prototype has only the generic members); CL-47 NaN/infinite `lastTs`; CL-46 listener unsubscribing a neighbour; CL-48 `ready` set after construction; rateLimit null-prototype map, `__proto__` round trip through JSON, window fully passed; randomCode empty-array source, draw-count bound, bounds valid; normalizeCode order/repeats and non-breaking space trim.

## Red result
All 5 suites fail with `Cannot find module '../apiError' | '../fakeStore' | '../rateLimit' | '../randomCode'`: the right reason, the files do not exist. 3 runs, all red (`qa-run3`). Before committing, the same tests ran 166/166 green against a throwaway reference build, so a failure after the build is the build, not the test. `eslint` on the five files: 0 problems. `tsc`: only the missing modules and the implicit-any and type errors they cause.

## Boundaries
Covered: zero, negative, NaN, Infinity, fractional and missing for length, max, windowMs and `lastTs`; first and last valid length (1, 128) and alphabet (2, 256); the byte limit for every byte 0..255; a window edge at exactly `windowMs` and one ms younger; a clock that goes back. Not covered: time zones (everything is epoch ms and UTC ISO); a clock beyond the Date range (year 275760).

## Not tested / spec gaps
- Real `randomBytes` entropy quality (only that the output is in the alphabet and two codes differ).
- Alphabets with characters outside the BMP (a surrogate pair counts as two characters in `.length`).

## Findings
- QA-R1 | P2 | FakeStore.now | spec is silent on a NaN or infinite `lastTs` (a damaged save); `max(Date.now(), NaN + 1)` is NaN and `toISOString()` throws, breaking "nothing throws" | src/app-kit/__tests__/fakeStore.test.ts (CL-47.8)
- QA-R2 | P2 | randomCode | spec says "draw more" but not what happens if the source never yields a usable byte (an endless loop on a broken source) | src/app-kit/__tests__/randomCode.test.ts (CL-53.10, CL-53.15)
- QA-R3 | P2 | createRateLimiter | spec is silent on `max` or `windowMs` of Infinity and on a non-integer `max` (1.5); the test only pins 0.5 | none
- QA-R4 | P2 | FakeStore.subscribe | spec is silent on the same function subscribed twice (a Set dedupes, an array does not) | none
- QA-R5 | P2 | createRateLimiter | spec is silent on a damaged persisted map (strings, NaN, non-arrays); tests require "no throw, counts as no usage" | src/app-kit/__tests__/rateLimit.test.ts (CL-50.16)
- QA-R6 | P2 | randomCode | an alphabet containing surrogate pairs is unspecified (length counts UTF-16 units) | none
- QA-R7 | P2 | handover drafts | all tests were tagged CL-42 and four were over-strict, vacuous or Infinity-demanding (see Review); the handover step should not hand over untagged drafts | none
- QA-R8 | P2 | prompt/tooling | the brief names `tools/*.mjs`; this repo has `scripts/*.mjs` | none

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for the fake backend pieces (CL-42..CL-57), review of the handover drafts
tool: agent-memory | ok | searched fake store rate limit random code, no prior finding
tool: agent-guard | ok | kill qa-tdd, exit 0
tool: agent-guard | ok | only-tests --base a5003be, exit 0
tool: Bash | ok | qa-run3 on the 5 new suites, 3x red (modules missing)
verdict: red
findings: 8
p0: 0
artifact: src/app-kit/__tests__/fakesEntry.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
