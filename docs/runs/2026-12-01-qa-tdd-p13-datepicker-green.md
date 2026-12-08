# qa-tdd run, 2026-12-01: P13 DatePicker (CG-30), green 3x

Red first: [qa:pre] commit with 3 test files (dateMath, DatePicker, native adapter and optional-peer checks). They failed because dateMath, DatePicker and datepickerNative did not exist. The two checks that passed while red (the import-graph walks and the package.json peer entries) were written to guard the build, not to drive it.

One test bug of mine, found before the build: the time-zone tests set `process.env.TZ` inside jest, which hands tests a COPY of the environment, so they passed in the wrong zone (a check that two zones disagree about one instant failed and exposed it). They now run in a child jest with TZ set before node starts (`dateMathZones.test.ts`, New York, Auckland, UTC) and assert the child is really in its zone. Committed as [qa:post].

Post-build: 13 more tests from reading the diff (value before min, 31 Jan then next month, datetime clamp at max, Escape on the time step, trigger pressed while open keeps the draft, minuteStep, iOS and Android datetime flows, no `now` prop). All passed, no product bug found.

Boundaries covered: month ends (28, 29, 30, 31 day months), leap day 29 Feb 2028 and the non-leap 2026 and 2100, year ends, DST changes in New York (8 Mar, 1 Nov) and Auckland (27 Sep, 5 Apr), a day number that does not exist at a gap hour (02:30 on a spring-forward day), min after max, min or max missing, clamp at exactly min and max, midnight and noon in 12 hour. Not covered: a real phone's native picker (no device; the adapter is proved against a jest mock of the package, as the architect asked), and layout widths (jest has no layout; seven columns at 320 pt is a UX finding to measure in a browser harness).

Full suite: 7353 tests, 3 runs with --runInBand (machine shared).

```qa
verdict: green
suite: jest | npx jest --ci --runInBand | 7353/0 7353/0 7353/0
suite: typecheck | npm run typecheck | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
QA-R1 | P2 | src/app-kit/__tests__/dateMathZones.test.ts | zone tests set TZ inside jest, which has a copy of process.env, so they ran in the wrong zone and passed; fixed in the test with a child process per zone, no assertion weakened | src/app-kit/__tests__/dateMathZones.test.ts
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests then green 3x for P13 DatePicker (CG-30.1 to CG-30.5)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-run3 jest 7353/0 x3; typecheck and lint 3x clean
verdict: green
findings: 1
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-p13-datepicker-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
