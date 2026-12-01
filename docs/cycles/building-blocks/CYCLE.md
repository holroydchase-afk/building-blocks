# Cycle: building-blocks (2026-12-01)
Status: card done (Dec 1); v1 and v2 tags pending a release link
Target: holroydchase-afk/building-blocks at origin/main 8b242d8591c087699c71a4c9e7933ce436ae73de (branch claude/project-thread-51l710). Owner thread: the coordinator's v1-to-v2 thread. Cycle id: building-blocks-1.

Process: studio-agents `docs/v1-to-v2-cycle.md`. Reviews start only after the current threads finish (Chase, Dec 1); this file starts none.

## Rubric (frozen on step 1, sha in frozen.json)
Full text: `rubric.txt` (this folder). Summary:
1. Target sizes read `theme.minTarget` (44 pt); Easy view set aside (Chase, Dec 1), not scored.
2. Accessibility label and visible word on every tappable control.
3. Text scales; no `allowFontScaling={false}` except the DateStamp mark.
4. Contrast 4.5:1 for text and accent text in every theme, mode and high-contrast set (the 7:1 tier belongs to Easy view, not scored).
5. No product words in src, stories or docs; `tokens.ts` imports nothing from React or React Native.
6. Strict TypeScript, lint clean, zero new `eslint-disable`, one entry per layer.
7. Story (Light, Dark), docs page and tests that pass 3 runs with no flake.
8. Blind grader: "Which of these two renderings of this component would a senior product engineer rather ship?" (Opus, both orders, arm stripped). Blocked on Gap 1 (no packet builder): until then no pairwise, counts and reviewer scores only.

## Units (63)
Rule for the split, so nobody picks: take sha256 of the string `building-blocks-1:` plus the unit id, read the first byte; a byte divisible by 3 goes to held-out, all others to dev. The list with each result is `units.txt`. Result: 41 dev, 22 held-out (35%). All 22 held-out units are components; chat, create-app and tokens-themes landed in dev by the rule (not moved by hand). Held-out is scored once, at step 5.

- 60 component units: one per page in `docs/components/` (30 are the files in `src/native/components/`, 30 are the Nov-era kit components in `src/native/kit.tsx`: AddCard, AddTile, AlertDialog, AvatarTile, BackButton, Badge, BottomSheet, Button, Card, Chip, Choice, DateStamp, EmptyState, ErrorState, Field, GroupedSection, IconButton, ImageTile, ListRow, Loading, MenuLine, MenuRow, Mosaic, Notice, Row, Screen, ScreenHeader, SearchField, Stack, Txt).
- 1 `chat`: `src/chat` (CH-1..CH-27, review round 1 done).
- 1 `create-app`: `create-app/` generator, template and bin.
- 1 `tokens-themes`: `src/native/tokens.ts`, `tokensExtra.ts`, `theme.ts`, ten themes.

Held-out (22): AddCard, AlertDialog, Carousel, Chip, EmptyState, Field, GroupedSection, KeyboardAvoidingForm, Mosaic, OtpInput, PasswordField, Popover, PullToRefresh, ScreenHeader, Select, Skeleton, Stack, StickySectionList, SwipeableRow, Switch, Tabs, Textarea.

Per-unit scores are filled in at steps 2 and 5 (score table lives in the card, `V1-V2.md`).

## Tags
v1: `v1/building-blocks/2026-12-01` @ 8b242d8591c087699c71a4c9e7933ce436ae73de (tag push is blocked from the cloud sandbox: sha recorded here, a person or the coordinator pushes the tag). v2: not yet.

## Evidence
v1 hard counts: not yet (`docs/cycles/building-blocks/v1/`). Reviews: not yet. Evals in between: not yet. Chase's marks: none yet (ask once, three pairs, after v2 exists).

Freeze inputs, ready: `units.txt` (prompts file) and `rubric.txt`. Step 1 command: `node scripts/eval-protocol.mjs freeze --prompts docs/cycles/building-blocks/units.txt --rubric docs/cycles/building-blocks/rubric.txt --out docs/cycles/building-blocks/frozen.json`, then `verify` must exit 0. Not run in this step (step 1 owns it; the protocol takes any text files, it hashes them).

## Starting backlog (open P2, from the Dec 1 run records)
Finding IDs restart at 1 in every record, so the same ID names different findings; cite them as `<record>:<ID>`. Open or recorded:
- Review records (UX): p2 UX-R2..R5; tier1-p1 UX-R3..R7; tabs-modal UX-R3..R6 (record lacks verdict and score, fails check-findings); select-menu UX-R4..R6; p5 UX-R2..R5; p6 UX-R2..R5; p7 UX-R1..R5; p8-popover UX-R2..R5; p9 UX-R1..R4; p10 UX-R1..R5; p11 UX-R2..R5; p12-carousel UX-R2..R5; p13-datepicker UX-R1..R5.
- QA records: foundation QA-R1; p2 QA-R2; p3-select-menu QA-R1..R4 (one flaky run under load, two red commits with tags qa-cycle cannot read); p5 QA-R1..R3; p6, p7, p9, p13 QA-R1; p8 QA-R1, R2; p11 QA-R1; p12 QA-R1, R2; tabs-modal QA-R1, R2; tier1-p1 QA-R1 (flaky run under load).
- HANDOFF: /chat UX-R11 (device check), CA-17 (phone proof), PS-R4 (web twin name), PS-R5 (bytes doc), create-app DEPS QA-R1, upload CL-116/117, withTimeout QA-R1/R2 (ms over 2^31-1, thenable work), ImageViewer to switch to our Modal (Escape recheck, UX-R4).
- Needs a phone, stays "confirm on device": VoiceOver, TalkBack, real keyboard, 44 pt, swipe and pinch.

## Real-use evidence (added Dec 1 by the coordinator): issue #76, unit `chat`, high priority
Filed from the MVP-o-matic front door after a reviewer pass at 360x640 (screenshots live in studio-agents `docs/evals/front-door-m23/`). Starting findings for the chat round, to be re-checked against the code before they get IDs: (1) new message's top is cut because auto-scroll pins the bottom (P1); (2) SimpleForm needs `defaultValue` and optional fields, so a prefilled "fix it" form is possible (P1); (3) InfoCard label cannot be hidden or renamed (P2); (4) empty state and reset message show a fixed prompt (P2); (5) quieter Button variant, edge alignment of cards and user bubble (P2). Overlap check: no open PR touches src/chat (checked Dec 1).

## Ranked risks (what a person hits first)
1. Two target-size regimes. The 30 new components read `theme.minTarget` (44) but `MIN_TARGET` 48 is still in `kit.tsx` (30 older components, incl. Button, Field, Card) and `src/chat/Composer.tsx`; CLAUDE.md now says 44 baseline. A first screen mixes 44 and 48 controls and rubric line 1 fails across the older half. Biggest risk.
2. Fresh-start path: `npx github:...#<tag>` works only from a tag that has the `bin` entry; v0.2.0 does not, v0.2.1 is not cut; and nobody has opened a generated app on a phone (CA-17).
3. Nothing proven on a device: focus trap, focus return, VoiceOver and TalkBack, keyboard over KeyboardAvoidingForm and Composer, swipe and pinch. Reviewers can only read code; any claim stays "confirm on device".
4. Overlay stack (Modal, Popover, Select, Menu, AppTabBar, ImageViewer on raw RN Modal, Toast needing tab-bar context): the most findings and shared internals, so one defect repeats across six units.
5. Quality record is uneven: IDs collide across records, tabs-modal review has no verdict or score, flaky jest runs under load were not reproduced, and no blind packet builder exists, so rubric line 8 cannot be scored yet.

## Rounds
| Round | Findings | Fixed | Open P0-P2 | PRs |
|---|---|---|---|---|
| (none yet) | | | | |

## Decisions to review / next step / blockers
- Decision: the 7:1 tier is not scored (Easy view set aside). Recommend keep.
- Decision: held-out is all components; chat, create-app and tokens-themes are dev. Recommend keep (the rule decided it).
- Next: step 1 (freeze, 0.5 session) by the coordinator once the in-flight threads end; push tag `v1/building-blocks/2026-12-01` on 8b242d8 first.
- Blocker: Gap 1 (pairwise packets for components) must be built test first before rubric line 8 can be scored.
