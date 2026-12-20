# qa-tdd 2026-12-20: post-build QA of scrubForLog and SensitiveField fuzz hardening (PR #199, branch duet/i385-scrub-fuzz)

Start commit 733d9d8 (the build). The PR's own commits are untagged (`test:` c7bea94, `fix:` 733d9d8), so the ledger cannot show the pre-build tests; red was checked by hand instead: with the product files and docs put back to c7bea94, the two fuzz files ran 14 failed, 27 passed (FUZZ-1..6 and FUZZ-SF-3 red for leaks, hangs and missing doc sections, the right reasons). FUZZ-SF-1, FUZZ-SF-2 and part of FUZZ-4 already held before the build.
Post-build 9b3e680 and 564f8c0 `[qa:post]`: 3000 seeded strings show the new linear JWT scan hides exactly what the replaced regex hid; value budget under and over, with no sensitive value past it; 8 vs 9 digits in six scripts, mixed scripts, mathematical digits, negative and boxed numbers; empty containers, holes, empty Error; ordinary keys kept; NFKC output pinned; SensitiveField autofill both directions on iOS, Android and the web.
Bugs, each red then fixed in a separate commit that touches no test file: BUG-1 d084102/f2d3e49, BUG-2 8835587/0a729ae, BUG-3 d33dd8d/a57df83, BUG-4 644fe46/39116b5, BUG-5 c5d714e/b6b7cbc. `qa-cycle verify --base 733d9d8` passes.
typecheck, lint, jest 14572/0 and test:scripts 280/0, each 3x green with qa-run3.
Boundaries covered: 8 and 9 digits, negative, boxed, empty, missing (undefined, null, holes), budget just under and over. Not covered: date or time-zone inputs (none in this diff), real devices and real password managers (SensitiveField web attributes are modelled as react-native-web 0.21 does).

QA-R1 | P1 | src/platform/scrub.ts DIGIT_RUN | a card or phone number split by en dashes, U+2010/U+2011 hyphens, figure or em dash or minus sign was printed in full (fixed BUG-1) | src/platform/__tests__/scrubFuzzPost.test.ts
QA-R2 | P2 | src/platform/scrub.ts items | one array item that throws while read turned the whole array into [unreadable], against the docs promise (fixed BUG-2) | src/platform/__tests__/scrubFuzzPost.test.ts
QA-R3 | P2 | src/platform/scrub.ts container | Symbol.toStringTag decided the boxed and binary paths: a boxed string tagged otherwise printed one key per character (an email spread over keys), a plain object tagged String was lost (fixed BUG-3) | src/platform/__tests__/scrubFuzzPost.test.ts
QA-R4 | P2 | src/platform/scrub.ts sensitive | a key using 1 for both i and l (cr3d3nt1a1) was not read as credential (fixed BUG-4) | src/platform/__tests__/scrubFuzzPost.test.ts
QA-R5 | P2 | src/native/components/SensitiveField.tsx hint | autoComplete={false} or 0 was kept, so on the web a stray autoCompleteType "off" switched autofill off for password and code; textContentType=false and importantForAutofill=0 kept on phones (fixed BUG-5) | src/native/__tests__/sensitiveFieldPost.test.tsx
QA-R6 | P2 | src/platform/scrub.ts LOOK_ALIKE | the look-alike table is partial: Cyrillic U+04BB in authorization, Armenian U+0585 in token and Greek lunate sigma U+03F2 in cookie still leak their values; docs claim Cyrillic and Greek look-alikes; decide between the Unicode confusables data or narrower docs | none
QA-R7 | P2 | HANDOFF decision note, value budget | each object entry costs two units, so a list of 3-field records is now cut after about 1,400 records (5,000 before); the note only mentions lists of numbers | none
QA-R8 | P2 | PR #199 commits | pre-build and build commits are untagged, so qa-cycle ledger and gate from origin/main cannot show the cycle; red checked by hand | none
QA-R9 | P2 | scripts/qa-cycle.mjs DECL | ledger counts only it( and test(, so red commits made of it.each read as adding no test; local red commits were rebuilt with plain it() | none

```agentrun
date: 2026-12-20
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: post-build QA of PR #199 scrubForLog and SensitiveField fuzz hardening (abundance-town#385)
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched scrub scrubForLog SensitiveField fuzz; QA-R4 and QA-R6 of 2026-12-08 relate (grouped digits, autofill lock), nothing covered Unicode dashes, tag dispatch or non-string hints
tool: Bash | ok | pre-build red checked at c7bea94; typecheck, lint, jest and test:scripts 3x each with qa-run3
tool: qa-cycle | ok | verify --base 733d9d8 passed (post 2, BUG-1..5 red then fixed)
verdict: green
findings: 9
p0: 0
artifact: src/platform/__tests__/scrubFuzzPost.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
