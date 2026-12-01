# qa-tdd, UX-R16 (dark danger vs accent hue), red, pre-fix

Start commit f6d2db0 (after `git fetch origin main` and a fast-forward merge; nothing committed or pushed). One test file added, no product file touched: `src/native/__tests__/uxR16.test.tsx`.

## Threshold and why
Hue distance of at least **30 degrees** (HSL hue of the sRGB color, shortest way round), plus a chroma floor of 100/255 so a grey danger cannot pass on a meaningless hue. 30 is one step on a 12-hue wheel; closer reads as one color family.

Today's dark danger is #E8605A (hue 3) on most themes and #ED807B on Avocado and Dragon fruit. Distance to the dark accent: Watermelon 3, Pomegranate 10, Paper 12, Blood orange 19, Fig 19, Beet 24, Dragon fruit 25, Red cabbage 80, Kiwi 79, Avocado 137. So 7 of 10 themes fail 30 (14 of 20 with the high-contrast set).

## Feasible envelope (computed, not assumed)
Constraints together: danger 4.5:1 on bg, surface and fill; luminance not above the accent (UX-R14); black onDanger 4.5:1 (relative luminance at least 0.175). Per theme the allowed luminance window (lowest needed to highest the accent allows) is non-empty everywhere, and every hue 0 to 359 can be reached inside it by choosing lightness and saturation:

| Theme | window (rel. luminance) | accent hue | max hue distance, any hue | max if danger must stay red (345 to 20) |
|---|---|---|---|---|
| paper | 0.248 to 0.404 | 14 | 180 | 29 |
| avocado | 0.334 to 0.549 | 140 | 180 | 155 |
| pomegranate | 0.212 to 0.348 | 353 | 180 | 27 |
| blood-orange | 0.232 to 0.280 | 22 | 180 | 37 |
| kiwi | 0.260 to 0.415 | 82 | 180 | 97 |
| fig | 0.231 to 0.399 | 22 | 180 | 37 |
| dragon-fruit | 0.337 to 0.541 | 337 | 180 | 43 |
| watermelon | 0.226 to 0.401 | 0 | 180 | 20 |
| beet | 0.225 to 0.320 | 338 | 180 | 42 |
| red-cabbage | 0.215 to 0.268 | 283 | 180 | 97 |

So no floor has to loosen: 30 degrees is feasible on all ten themes. The catch is a product call, not a QA one: on Paper, Pomegranate and Watermelon, a danger 30 degrees from the accent cannot be red. It is orange (hue 30 to 50) or magenta (hue 320 or less). A single shared hue cannot work either: accent hues span the wheel, and the best shared hue (about 211, blue) is 71 degrees from the nearest accent but is not a danger color. The fix therefore needs a per-theme dark danger, which `build` already allows (it nudges per theme). A narrow window on Blood orange (0.232 to 0.280) and Red cabbage (0.215 to 0.268) means the engineer has little lightness room there.

Note the review's own suggested fix (darken toward 214,64,58, same hue) would pass luminance floors but fail this hue test; AC-R16 in the review is a different metric (40 in the red-green channel difference). If the coordinator wants both, the engineer should check AC-R16 too (not tested here).

## Tests (ID UX-R16 in every title)
- Hue and chroma, paletteFor dark, 10 themes x normal and high-contrast: 20 tests.
- Regression guards, same 20 sets: FRUIT-5 4.5:1 on bg, surface and fill; UX-R14 not lighter than the accent; black onDanger at 4.5:1. All green now.
- Light mode untouched (danger #B3261E, white words): green.
- Badge dark, accent and danger pills side by side, 40 combos (light ones return early): hue plus words 4.5:1 plus pill vs page 4.5:1.
- AppTabBar dark, count badge vs the selected tab's accent word: hue plus count words 4.5:1.
- A themed Badge reads the palette danger (guards the source of truth).

## Red result
122 tests: 80 pass, 42 fail, identical on 3 runs. Every failure is a hue distance under 30 (examples: "accent pill #DE9A73 and danger pill #E8605A are 19 degrees apart"; Paper, Pomegranate, Blood orange, Fig, Dragon fruit, Watermelon, Beet, each normal and high-contrast, on all three of palette, Badge and AppTabBar). No failure comes from a floor. Avocado, Kiwi and Red cabbage already pass, so they are the controls.

## Not covered
Light mode hue (not in scope); AC-R16's 40-channel-difference metric; a real-device or capture look at whether orange or magenta still reads as danger (needs the ux-reviewer's shots); Easy view; only count 3 and 99 on Badge. Not run: a whole-repo suite (the new file only; CA-16 was already red before this, QA-R1 from the round 1 run).

## Tool lines
tool: agent-guard | ok | kill qa-tdd (exit 0)
tool: agent-guard | ok | only-tests --base f6d2db0 (exit 0)
tool: agent-memory | ok | searched danger accent hue dark, no prior UX-R16 finding
tool: agent-guard | not run | cost (see the agentrun block)

## Findings
QA-R8 | P2 | dark danger vs accent (Paper, Pomegranate, Watermelon, Blood orange, Fig, Beet, Dragon fruit) | UX-R16: hue distance 3 to 25 degrees, under 30 | src/native/__tests__/uxR16.test.tsx
QA-R9 | P2 | dark danger on Paper, Pomegranate, Watermelon | product decision: 30 degrees from these accents cannot stay red (max 29, 27, 20 inside a red band); the danger will be orange or magenta there | none

```qa
verdict: red
red: 42 of 122 UX-R16 tests fail on 3 of 3 runs, all for one reason: the dark danger fill is under 30 degrees of hue from the dark accent on Paper, Pomegranate, Blood orange, Fig, Dragon fruit, Watermelon and Beet (3 to 25 degrees), seen on the palette, on Badge and on the AppTabBar count badge; the 80 passing tests are the floors (FRUIT-5, UX-R14, onDanger 4.5:1, light mode) and the three themes already distinct
suite: uxR16 | npx jest --ci src/native/__tests__/uxR16.test.tsx | 80/42 80/42 80/42
QA-R8 | P2 | dark danger vs accent, 7 of 10 themes | UX-R16: dark danger is 3 to 25 degrees of hue from the accent, threshold 30 | src/native/__tests__/uxR16.test.tsx
QA-R9 | P2 | dark danger on Paper, Pomegranate, Watermelon | 30 degrees is feasible with every floor kept, but not while staying red (max 29, 27, 20 in a 345 to 20 band); the danger there becomes orange or magenta, a product call | none
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for UX-R16 (dark danger hue vs accent)
tool: agent-guard | ok | kill qa-tdd
tool: agent-guard | ok | only-tests --base f6d2db0
tool: agent-memory | ok | searched danger accent hue dark
verdict: red
findings: 2
p0: 0
artifact: src/native/__tests__/uxR16.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```

## Outcome (thread, Dec 1): not built
The red test file `uxR16.test.tsx` was removed unmerged. The engineer's envelope search showed a 30 degree hue gap from the accent cannot be reached inside a red-family band (hue 330 to 20) on Pomegranate (best 22.8), and reaches it on Watermelon and several others only by moving danger to a hot pink at the band edge, which may not read as danger. UX-R16 stays an accepted P2 trade-off: the coral danger is kept, and any fix should separate the badge by shape or outline rather than hue. Reopen with the standards rebase.
