# qa-tdd run, 2026-12-01: P12 Carousel, green 3x

Tests: carousel.test.tsx (CG-25.1..25.4, 109 tests including 40 theme combinations x 3 checks). Red first for the right reason (Carousel not exported: "Element type is invalid ... undefined"), then green. The final run is after the ux-reviewer fix (UX-R1, red then fixed). Two test bugs of mine were fixed after the build, in the test file only: slides and dots are hidden from the accessibility tree on purpose, so the queries needed `includeHiddenElements`; and index 2.6 rounds to page 3, so the counter reads "4 of 5". The full suite is 6563 tests; runs used `--runInBand` because the load average was about 6.

```qa
verdict: green
suite: jest | npx jest --ci --runInBand | 6563/0 6563/0 6563/0
suite: typecheck | npx tsc --noEmit | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
QA-R1 | P2 | right-to-left scroll offsets | proven in jest only (slides laid out reversed under direction ltr, page p at offset (N-1-p)*width); not seen on a real RTL phone or in a browser | none
QA-R2 | P2 | controlled carousel after a swipe | if the parent ignores onIndexChange after a swipe, the scroller stays on the swiped page while the counter shows the prop; it re-aligns on the next prop or width change | none
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests then green 3x for P12 Carousel (CG-25)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | jest 6563/0 x3 (runInBand); typecheck and lint 3x clean
verdict: green
findings: 2
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-p12-carousel-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
