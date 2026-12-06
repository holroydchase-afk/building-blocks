# ux-reviewer: chat user bubble edge (2026-12-06)

Hi, I'm the ux-reviewer. I looked at one change: `src/chat/MessageList.tsx`, the user's bubble edge going from 2 px `c.accent` to 1 px `c.line` on the page colour (`bg`). Branch claude/chat-bubble-k2-k3, uncommitted. Reviewed as the least tech-savvy chat user (a grandparent reading a long thread) and as the harshest critic. Not rendered: no Storybook is built here and a render is not cheap, so this is a review by tokens and code. I computed `line` against `bg` for all 10 themes, light and dark, normal and high contrast, plus the mono palette (`contrast()` from `src/native/tokens.ts`, 44 sets). Confirm on a phone: how faint the edge looks on a real screen in sunlight.

Hard rules checked: CLEAN-1 pass (bubble padding and gaps unchanged, SPACE.md/sm), CLEAN-2 not verifiable (no fonts changed), CLEAN-3 pass (accent no longer on bubbles, so it only means "act here"), CLEAN-4 pass (user right, assistant left, same radius RADIUS.medium), CLEAN-5 pass (same edge token as other dividers), CONTRAST-1 pass (bubble fill is unchanged `bg`, ink on it is 7:1 as before), CONTRAST-2 fail (UX-R1, normal sets only; a bubble is not a control, so P2), CONTRAST-3 pass (right alignment and a spoken "You:" prefix carry the speaker, not the edge colour alone), DARK-1 not verifiable (system setting, not in this diff), DARK-4 not verifiable (bg values are unchanged by this diff), DARK-5 pass (bubbles are told apart by an edge, not a shadow)

## Verdict: Ready, 8/10 (bar is 8)
- Least tech-savvy reader: still knows which words are theirs: they sit on the right, in a rounded outline, and the assistant's sit on the left with no outline. Nothing reads as an error now. Screen readers hear "You: ..." / "Assistant: ..." (MessageList.tsx:124, 129), so the speaker does not depend on the edge.
- Harshest critic: "Okay, quiet. I can barely see the box on the cream theme, but it doesn't look like a validation error any more."

## Evidence (measured from tokens)
`line` against `bg`, lowest to highest across the 10 themes and mono:

| Set | line vs bg |
|---|---|
| Light, normal | 1.22 to 1.28 (paper 1.25, beet 1.22) |
| Dark, normal | 1.33 to 1.63 |
| Light, high contrast | 4.39 to 5.50 |
| Dark, high contrast | 4.76 to 5.48 |

- Is the user bubble told apart by more than colour? Yes, three ways that are not colour: it has a 1 px edge (the assistant has `borderWidth: 0`), it is `alignSelf: flex-end` vs `flex-start`, and the spoken prefix differs. Colour does not enter into it, because both bubbles use `bg`.
- Normal sets: the edge is a hairline at 1.2 to 1.6:1, below the 3:1 non-text bar (CONTRAST-2). The alignment does most of the work there.
- High-contrast sets: the edge is at least 4.39:1, clear. (Lowest case is 4.39 against the page, just under the 4.5 `nudge` aims at against `surface`; still above 3:1.)
- The 2 px accent edge was 3:1 or better but it is the colour the product uses for "act here" and for focus, which is what made it read as an error. The change is right.

## Findings
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UX-R1 | P2 | V6+CONTRAST-2 | `MessageList.tsx` user bubble, light normal sets | On the cream and pale themes the 1 px `line` edge is 1.22 to 1.28:1: a person with low vision or a phone in sunlight may see no box at all and rely only on right-alignment. | Optional: use `c.tabLine` (the 3:1 grey already built from `line`) for the user's edge only. It stays grey and is not the accent. If it looks heavy on a phone, keep `line` and leave this as is. Decide after seeing it on a device. |
| UX-R2 | P2 | G12 | `docs/chat/README.md` accessibility bullet | The sentence says the page colour is kept because "a darker fill would drop pomegranate light below 7:1", which is true but names one theme; the bullet is three claims in one line. | Split into two short bullets: "Both bubbles use the page colour, so ink is 7:1 in every set." and "Yours has a 1 pt `line` edge, never the accent; the assistant's has none." |

## Cut list
Nothing to cut: the diff is one border colour, one border width and one doc sentence.

## Acceptance criteria
- AC-UX1: Given the Chat story in any theme, light or dark, When a user bubble and an assistant bubble are on screen, Then only the user's has an edge and it is not the accent colour (auto, already covered by CS-20..CS-23).
- AC-UX2: Given high contrast on, When the Chat story renders, Then the user's edge is at least 3:1 against the page (auto, tokens show 4.39 or more).
- AC-UX3: Given a real phone in light mode on Paper, When a person looks at their own message at arm's length, Then they can see its outline (manual, confirm on device; decides UX-R1).

```findings
verdict: Ready
score: 8/10
UX-R1 | P2 | V6+CONTRAST-2 | MessageList user bubble, light normal sets | 1 px line edge is only 1.22 to 1.28:1 on the page, so the box may vanish for low vision | Optionally use c.tabLine (3:1 grey) for the user's edge; confirm on a phone first
UX-R2 | P2 | G12 | docs/chat/README.md accessibility bullet | One bullet carries three claims and names one theme | Split into two bullets: both bubbles use page colour (7:1); yours has a 1 pt line edge, never the accent
```
