# staff-pm, states follow-ups (SPEC-COMPONENT-STATES-2)

Spec: docs/product/SPEC-COMPONENT-STATES-2.md. Split into 4 PRs: A (ENG-R1, ENG-R2), B (three P3s), C (QA-R8 todo rows), D (QA-R9 note, QA-R10 passes).

PM-R1 | P2 | src/native/stateCoverage.ts | 28 todo rows pass the drift guard and the label names merged batch M1.3 | CS2-7..CS2-10 (no todo, test IDs exist, honest n/a with reason, no n/a disabled where a disabled prop exists)
PM-R2 | P2 | Select, Menu, Popover, DatePicker show/open | a disabled trigger can still open by key, defaultOpen or a direct onPress | CS2-1..CS2-3
PM-R3 | P2 | Tabs segmented | selected disabled tab uses disabledInk on the accent pill; tabIndex 0 sits on the disabled tab | CS2-4..CS2-6
PM-R4 | P3 | tokensExtra disabledFill, OtpInput, kit spinner boxes | fill equals enabled fill; OtpInput fill shows in gaps; 26/28 literals | CS2-17..CS2-19
PM-R5 | P2 | qa-cycle verify | exits 1 on commits that edited tests; no tool waiver exists | documented note CS2-20, fix commits touch no tests CS2-21
PM-R6 | P2 | CS-14 and ux-reviewer pass | manual web Tab pass and a real ux-reviewer run not done | CS2-22..CS2-24; Playwright 1.63 and chromium exist in the sandbox, a Storybook web build is unproven here

lint-ok: SL-2 triage log with no new list or input; empty cases are in the spec.
lint-ok: SL-7 no README or copy claim changes.

```spec
verdict: ready
bet: A reviewer tabbing and tapping the kit never reaches a disabled trigger that opens, a dead tab stop or a coverage row that says todo while passing; it worked when the CS-28 map has 0 todo rows and the web Tab pass and ux-reviewer pass are recorded.
step: M2.1 | PR A: ENG-R1 and ENG-R2 | CS2-1..CS2-6 green 3x | 1 session
step: M2.2 | PR B: three P3s | CS2-17..CS2-19 green 3x | 1 session
step: M2.3 | PR C: QA-R8 todo rows | CS2-7..CS2-16 green 3x | 1 session
step: M2.4 | PR D: QA-R9 note and QA-R10 passes | CS2-20..CS2-24 met | 1 session
criterion: CS2-7 | auto | Given every value in STATE_COVERAGE, then 0 values start with "todo" and 0 contain "batch M1"
cut: Adding disabled to components that lack it | a new prop is a feature
risk: A todo row hides a real defect | CS2-7
decision: QA-R9 as a documented note | recommend the note, the tool is synced from studio-agents
handoff: qa-tdd | failing tests per PR in order | red for the right reason
```

```agentrun
date: 2026-12-03
agent: staff-pm
product: building-blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: scope the states follow-ups ENG-R1, ENG-R2, QA-R8..R10 and three P3s
tool: agent-guard | ok | kill staff-pm
tool: agent-memory | ok | states disabled coverage
tool: Bash | ok | check-spec and spec-lint exit 0 on SPEC-COMPONENT-STATES-2.md
verdict: ready
findings: 6
p0: 0
escalated: yes
escalation_reason: harness showed no token or cost count
```
