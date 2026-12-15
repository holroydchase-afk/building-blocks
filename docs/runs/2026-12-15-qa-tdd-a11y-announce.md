# qa-tdd run: A11Y-FIX-1..4, status words a screen reader never heard (Loading, Spinner, UploadStatus, VideoPlayer)

Branch duet/a11y-announce, start commit 659db81cae10b78905d1a382fa5ed4a96060d8a9 (main). Source: the four P1 lines in docs/product/A11Y-CODE-FOLLOWUPS.md.

## Cycle
- Red first: src/native/__tests__/a11yAnnounceFixes.test.tsx (iPhone and Android, AccessibilityInfo spy, platform from the ThemeProvider os prop) and src/native/__tests__/a11yAnnounceWeb.test.tsx (the real DOM of a jsdom page set as the global document; fake timers). Commit fb6a1ef: 25 failed, 9 passed (the 9 are guards: Android live regions kept, Spinner iPhone once on mount, nothing announced while loading or playing). One more red test per bug in [qa:red A11Y-FIX-n] commits 81818ab, 9bf48f5, 1cea74c, 41885db.
- Fixes, one [qa:fix] commit each, no test file touched: 05dacf7 (FIX-2, new helper components/_internal/announce.ts plus Spinner), a3f6564 (FIX-1 Loading), f967b28 (FIX-3 UploadStatus), 3bbbbf6 (FIX-4 VideoPlayer).
- Post-build [qa:post] 6c62434: 10 tests (web drops the components' own live region so words are read once, debounce of quick changes, empty words make no region, app title and words in the announcement, a job leaving the list, "0 of" never read, new error words re-announced, a new file starts clean).
- Docs 6afc543: the four Accessibility sections say what the code does per platform and cite 4.1.3; the four P1 lines are marked fixed.
- Choice beyond the ticket: on the web Loading and UploadStatus no longer set their own polite live region, because the shared region now speaks and both would read each change. iPhone and Android keep theirs (existing CL-16 and US-2 tests unchanged and green).

## Runs
- npm run typecheck, npm run lint: clean.
- jest x3 (qa-run3): 13431/0 13431/0 13431/0, green.
- site-a11y-notes and site-a11y-notes-post x3 (qa-run3): 125/0 x3, green.
- npm run test:scripts once: 277 pass, 3 fail, 143 skipped. The 3 failures are CL-5 in lean-core-wave1.test.mjs, which need the archive commit 7563347 in the clone; this worktree is shallow (git rev-parse --is-shallow-repository = true), so they fail the same on base 659db81. Not caused by this branch.
- qa-cycle verify --base 659db81: exit 0. Ledger: post 10, red and fixed A11Y-FIX-1..4, pre 0 (see QA-R6).

Boundaries covered: empty words (Loading iPhone and web), same words again (no re-announce), quick changes inside the delay, a batch at 0 of 1, all jobs published (null, silent), a failed job, a waiting batch, error words changing while failed, failing again after Try again, no page (node env, no document: no throw, no call). Not covered: real VoiceOver, TalkBack and browser screen readers (no device or browser here), and a page with no body.

## Findings
QA-R1 | P2 | src/native/components/VideoPlayer.tsx | the error line can be read twice: Android assertive live region plus announceForAccessibility, web alert role plus the shared status region; needs a real TalkBack and browser screen reader check | none
QA-R2 | P2 | src/native/components/_internal/announce.ts | the shared web region keeps the last words, so browse mode can land on a stale status at the end of the page; clearing it later is a product call | none
QA-R3 | P2 | src/native/components/UploadStatus.tsx | when the last job is sent the list renders null and the finish is never announced; spec silent | none
QA-R4 | P2 | src/native/components/UploadStatus.tsx batchLabel | a batch of one reads "Sending 1 of 1 items" (plural), older than this branch, now also spoken | none
QA-R5 | P2 | src/native/__tests__/a11yAnnounceWeb.test.tsx | hand-built jsdom page because the RN jest preset cannot run under jest-environment-jsdom; jsdom is only a transitive dev dependency via jest-expo | src/native/__tests__/a11yAnnounceWeb.test.tsx
QA-R6 | P2 | commit fb6a1ef | [qa:pre] tag at the end of the subject, so the ledger reads the commit as untagged and counts 0 pre-build tests; red commits carry the ids; miss logged (tag-not-at-subject-start) | none
QA-R7 | P2 | scripts/qa-cycle.mjs gate, commit 29e92fc | gate counts evals/agent-misses/qa-tdd-inbox.jsonl as product code, so committing the miss that "miss add" writes trips "untagged commit touches product code"; with HANDOFF.md unchanged (main session owns it) gate exits 1 on those two reasons only | none

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: A11Y-FIX-1..4 from docs/product/A11Y-CODE-FOLLOWUPS.md (Loading, Spinner web, UploadStatus iPhone, VideoPlayer error line), red tests then fixes on duet/a11y-announce
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked announce, live region, VoiceOver: Toast UX-R1 precedent and the batch 5, 8 and 10 findings that became these four lines; nothing already covered them
tool: Bash | ok | red run 25 failed 9 passed, then one red test per [qa:red] commit
tool: qa-run3 | ok | jest 13431/0 x3, site-a11y-notes 125/0 x3
tool: qa-cycle | ok | verify --base 659db81 exit 0
tool: Bash | ok | typecheck and lint clean; test:scripts 3 CL-5 failures from the shallow clone, same on base
tool: agent-guard | ok | cost
tool: check-agent-run | ok | this run log
tool: qa-cycle | failed | gate --base 659db81: HANDOFF.md unchanged (main session's) and the untagged miss-inbox commit (QA-R7)
verdict: green
findings: 7
p0: 0
artifact: src/native/__tests__/a11yAnnounceFixes.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
