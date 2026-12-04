# Docs site PR 4 review, round 1 (2026-12-04)

Goal: "a pixel-close match of React Native Reusables' docs, black and white, one light/dark switch". Build reviewed: claude/project-thread-pc25h3 @ 3406ae1, site-dist + Storybook served locally under /building-blocks/. Shots: `docs/runs/shots-site-pr4/` (1886x858 and 390x844, light and dark). Not checked: real phone. Known and deferred to PR 5 (not failed): one live example per page (Button shows 7), Toast does not appear on tap, Components menu lists 4 pages, Blocks link to Storybook, old ?path= links (ARC-R5).
Agents: ux-reviewer.

## Verdict: Blocker (score 7/10, bar 8)
- Recruiter, phone, 90 s: lands on Introduction, learns nothing about what this is, and has no menu and no way home.
- Hiring manager, laptop: chrome is a close Reusables match (same 255 px sidebar, 796 px column, Preview/Code tabs, rail); Toast's API table is broken.
- Critic: "Introduction to what? It's a heading and an npm command."

## Findings
| ID | Pri | Where | Problem | Fix |
|---|---|---|---|---|
| UXR-R1 | P0 | Introduction, all widths (intro-wide-light.png) | S3/T1: no line saying what Building Blocks is, no link back to the portfolio on any page | Lead under h1 (16px, muted): "Accessible React Native components and screen blocks, with a Storybook catalog. Built by Chase Holroyd." Top bar, before the switch: 14px link "chaseholroyd.com" to https://chaseholroyd.com/ |
| UXR-R2 | P1 | All pages, 390 (button-phone-light.png) | D2: sidebar hidden under 900px and the brand with it; no menu, no home link | Tonight: show "Building Blocks" (16px/500, href /building-blocks/) at the left of the top bar under 900px; menu sheet in PR 5 |
| UXR-R3 | P1 | Toast, API Reference, 1886 (toast-wide-light-full.png) | V8: the "useToast() returns..." row sits in the nowrap Prop column; table 1007 px in a 794 px box, every description scrolled out of view | Prop cell `useToast()`, the sentence in Description; first column max-width 220px, white-space normal |
| UXR-R4 | P2 | Preview/Code tabs, all | G7+CONTRAST-1 measured: "Code" 4.16:1 (#737373 on #f0f0f0) | Unselected tab text #636363 (5.2:1) |
| UXR-R5 | P2 | All | DARK-1: ignores the system setting, always opens light | No saved choice and no ?mode: use prefers-color-scheme |
| UXR-R6 | P2 | Light/dark switch, 390 | G8 measured 28x28 | 44x44 hit area under 900px, icon stays 16px |
| UXR-R7 | P2 | Docs chip to Storybook (storybook-button-wide-light.png) | CLEAN-5+D6: same Button turns rust-orange; Storybook brand has no link back | brandUrl '/building-blocks/' in .storybook/manager.ts; chip label "Storybook" |
| UXR-R8 | P2 | Toast, Usage | Snippet wraps in `<Frame>`, which the package does not export | Drop story-only wrappers from generated usage |
| UXR-R9 | P2 | Button lead | "Easy view" is product jargon (engineer flag) | "...at least 44 pt (48 pt in the larger-target preset)." |
| UXR-R10 | P2 | Dark, all | DARK-4: page #050505, text #f8f8f8 | Page #0a0a0a, text #ededed; or record the black-and-white goal as an exception |

## Acceptance criteria
- AC-R1: Given /building-blocks/ at 390 and 1886, Then the first screen shows the lead sentence and a visible link to https://chaseholroyd.com/ (auto)
- AC-R2: Given any page at 390, Then a link named "Building Blocks" to /building-blocks/ is visible in the top bar (auto)
- AC-R3: Given Toast at 1886, Then .table scrollWidth <= clientWidth (auto)
- AC-R4: ux-rules reports 0 G7 failures on component pages (auto)

Hard rules checked: DARK-1 fail (UXR-R5), DARK-4 fail (UXR-R10), DARK-5 pass (preview box #0a0a0a on #050505 plus 1px #262626 border, no shadow), CONTRAST-1 fail (UXR-R4), CONTRAST-2 pass (checkbox and arrow borders visible in both modes; search field also carries icon and placeholder), CONTRAST-3 pass (current page by weight and fill, not color), CLEAN-1 pass (56px section gaps, 450px preview), CLEAN-2 pass (2 families: system-ui, ui-monospace), CLEAN-3 pass (primary ink #0a0a0a, secondary #737373, neutrals #fafafa/#e5e5e5; red only on Delete), CLEAN-4 pass (one 533px left edge for h1, lead, tabs, sections), CLEAN-5 fail (UXR-R7)

```findings
verdict: Blocker
score: 7/10
UXR-R1 | P0 | S3+T1 | Introduction, all widths | No line on what it is, no way back to the portfolio | Lead sentence plus chaseholroyd.com link in the top bar
UXR-R2 | P1 | D2 | All pages, 390 | No menu and no home link under 900px | Building Blocks link at left of top bar under 900px
UXR-R3 | P1 | V8 | Toast API table, 1886 | Long nowrap Prop cell hides every description | Move the sentence to Description; first column max 220px, wrapping
UXR-R4 | P2 | G7+CONTRAST-1 | Preview/Code tabs | Code tab 4.16:1 measured | Unselected tab text #636363
UXR-R5 | P2 | DARK-1 | All pages | Ignores system appearance | Default to prefers-color-scheme
UXR-R6 | P2 | G8 | Mode switch, 390 | 28x28 target measured | 44x44 hit area under 900px
UXR-R7 | P2 | CLEAN-5+D6 | Docs chip to Storybook | Button changes color, no way back | brandUrl /building-blocks/, chip says Storybook
UXR-R8 | P2 | G6 | Toast usage | Snippet uses unexported Frame | Drop story-only wrappers
UXR-R9 | P2 | plain language | Button lead | Easy view jargon | Say larger-target preset
UXR-R10 | P2 | DARK-4 | Dark mode | Near pure black and white | #0a0a0a page, #ededed text, or log exception
```

```uxrun
date: 2026-12-04
product: Building Blocks
tier: advisory
model: claude-opus-5-5
tokens: 0
cost_usd: 0
flow: docs site intro + 4 component pages + Storybook Docs | phone, laptop | docs/runs/shots-site-pr4
finding: UXR-R1 | P0 | S3+T1 | docs/runs/shots-site-pr4/intro-wide-light.png | No line on what it is, no way back to the portfolio | Lead sentence plus portfolio link
finding: UXR-R2 | P1 | D2 | docs/runs/shots-site-pr4/button-phone-light.png | No menu and no home link under 900px | Brand link in the top bar under 900px
finding: UXR-R3 | P1 | V8 | docs/runs/shots-site-pr4/toast-wide-light-full.png | API table descriptions scrolled out of view | Move sentence to Description, wrap first column
finding: UXR-R4 | P2 | G7+CONTRAST-1 | docs/runs/shots-site-pr4/button-wide-light.png | Code tab 4.16:1 | Tab text #636363
finding: UXR-R5 | P2 | DARK-1 | site/main.tsx | Ignores system appearance | prefers-color-scheme default
finding: UXR-R6 | P2 | G8 | docs/runs/shots-site-pr4/button-phone-light.png | 28x28 mode buttons | 44x44 hit area
finding: UXR-R7 | P2 | CLEAN-5+D6 | docs/runs/shots-site-pr4/storybook-button-wide-light.png | Button color differs, no way back | brandUrl and chip label
finding: UXR-R8 | P2 | G6 | docs/runs/shots-site-pr4/toast-wide-light-full.png | Unexported Frame in snippet | Drop wrapper
finding: UXR-R9 | P2 | plain language | docs/runs/shots-site-pr4/button-wide-light.png | Easy view jargon | Plain wording
finding: UXR-R10 | P2 | DARK-4 | docs/runs/shots-site-pr4/checkbox-wide-dark.png | Near pure black and white | Softer neutrals or exception
verdict: Blocker
rechecked: no
escalated: yes
escalation_reason: harness showed no token or cost count
```

```agentrun
date: 2026-12-04
agent: ux-reviewer
product: Building Blocks
tier: advisory
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: docs site PR 4 (intro, Button, Checkbox, Accordion, Toast) and Storybook at /building-blocks/storybook/, 1886x858 and 390x844, light and dark
tool: agent-guard | ok | kill ux-reviewer not tripped
tool: ux-rules | ok | 0 failures on intro; G7 Code tab 4.16:1 on component pages
tool: agent-guard | ok | cost under 1.00 USD cap
verdict: Blocker
findings: 10
p0: 1
artifact: docs/runs/2026-12-04-ux-reviewer-site-pr4.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
