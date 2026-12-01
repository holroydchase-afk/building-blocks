# Building Blocks dev units, review round 3 (2026-12-01)

Goal: "For each unit say what actually differs, and classify: (a) 44 baseline trade-off, (b) story change only, (c) real v2 regression, (d) grader noise." Build reviewed: v1 and merged v2 shots in /tmp/claude-0/cycle/{v1,v2}/<Unit>/shots/, 13 units x 6 shots (320, 390, 1280; light, dark), compared by pixel diff plus side-by-side at 390 light/dark and 320/1280 for the larger diffs. Not checked: running components, real devices, contrast beyond the one measured below.
Agents: ux-reviewer.

## Verdict: Needs changes
- Least tech-savvy user: every v2 control is still 44 pt or more and labelled; nothing got harder to hit or read.
- Harshest critic: "Why is the 99+ badge hot coral at night now? It used to be soft." Visual score for these 13 units: 8/10, no P0 or P1.

Why graders preferred v1 (summary): 11 of 13 units differ only by the deliberate 48 to 44 control height, so v2 looks a little tighter. Two (AppTabBar, Badge) look identical in light and differ only in the dark danger badge. No unit shows a broken layout.

## Classification
| Unit | Class | What actually differs (measured) |
|---|---|---|
| AppTabBar | (c) minor, UX-R16 | Light shots pixel-identical. Dark: the "3" badge fill changed from pale pink (242,184,181) to coral (232,96,90). Nothing else. |
| Badge | (c) minor, UX-R16 | Same: light identical; dark "99+" pill pale pink to coral. |
| BottomSheet | (a) plus scrim | Rows and Close 48 to 44, sheet 16 px shorter at 390. Scrim darker in light (page 148 to 136 grey), a hair lighter in dark (7 to 10). Docs line now says 44 pt, 48 with Easy view. |
| Button | (a) | Every button 48 to 44 high, list ends 48 px higher. Labels, colors, spinner, disabled the same. |
| ErrorState | (a) | Try again / Reload buttons 48 to 44; gaps shrink with them. Text and colors same. |
| IconButton | (a) | Add and Close stacks 4 px tighter each; glyph and label the same. |
| ImageViewer | (a) | Only the "Open the pictures" trigger shrinks 48 to 44. Story is a closed viewer in both arms, so no story change here despite the README caveat. |
| MenuRow | (a) | Rows 85 to 81 px; card 12 px shorter. Icon, value, chevron, "2 new" same. |
| Screen | (a) | Footer Save 48 to 44; divider sits 4 px lower. Title and body same. |
| SearchField | (a) | Field 48 to 44. Placeholder, icon, fill same. |
| Toast | (a) | Three trigger buttons 48 to 44. Docs and props files are identical between arms; neither arm's shot shows a toast itself, only the triggers (same limit in v1 and v2). |
| BackButton | (a) | Same chevron and "Settings"; text sits 2 px higher at 44. One order tie, one v1 win: noise-level. |
| ListRow | (a) | Rows 3 to 4 px shorter; long two-line title still wraps in full at 320 and 390. One order tie: noise-level. |

Classes: (a) 11 units, (c) 2 units (one cause), (b) 0, (d) 0. Light mode is pixel-identical for AppTabBar and Badge, so graders who saw only those two light shots would see no difference; the dark pair is the only visible cause there.

## Findings
| ID | Pri | Where | Problem | Fix |
|---|---|---|---|---|
| UX-R16 | P2 | Badge and AppTabBar badge, dark, all viewports | v2 dark danger fill is coral (232,96,90), close to the orange accent pill (255,138,101) beside it, so a count badge and an "Unread" label read as one color; v1's pale pink told them apart and looked quieter. Text contrast is fine (black on coral, about 6.3:1 measured). Deliberate since UX-R14, so a trade-off, not a bug. | Keep black words; darken the dark danger fill toward (214,64,58) so it separates from the accent by hue, or keep UX-R14 and add a Badge story line saying danger and accent share a family in dark. Re-check 4.5:1 for the words. |

Hard rules checked: CLEAN-1 pass (shots keep 16 to 30 px gutters), CLEAN-2 pass (1 sans family), CLEAN-3 pass (warm neutrals plus one red accent; danger and accent close in dark, UX-R16), CLEAN-4 pass (shared left edges in every list), CLEAN-5 pass (same radii and heights across the 13 units), CONTRAST-1 pass (dark badge words 6.25:1 measured; light text not re-measured), CONTRAST-2 not verifiable (icons not measured), CONTRAST-3 pass (badges carry numbers or words), DARK-1 not verifiable (needs code or the system setting), DARK-4 pass (page about #121210, never pure black), DARK-5 pass (sheet and card are lighter surfaces than the page, no shadow).

## Acceptance criteria
- AC-R16: Given Badge in dark with tones danger and accent side by side When shot at 390 Then the two fills differ by at least 40 in the red-green channel difference and the words keep 4.5:1 (auto).

```findings
verdict: Needs changes
score: 8/10
UX-R16 | P2 | V6 | Badge and AppTabBar badge, dark, 320/390/1280 | Dark danger fill (232,96,90) sits close to the accent pill (255,138,101); danger and accent read as one color, and it looks heavier than v1's pale pink | Darken dark danger fill toward (214,64,58) keeping black words at 4.5:1, or document the shared family in the Badge story
```
