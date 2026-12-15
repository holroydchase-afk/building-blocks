# SPEC-SITE-A11Y-NOTES: accessibility notes and a full API table on every component page

Ask (Chase, Dec 15): roll the Reusables-style page (Accordion, Button, Checkbox, Toast) out to every exported component. Each page: a one-line purpose, a live example, a props table, and accessibility notes (WCAG 2.2, Apple HIG, Material 3). About 8 components per PR, tests first. Never deploy, never touch PR 164, never change repo settings, visibility or names.

Where it stands (main, 6263cfa): the generated site (`scripts/site-pages.mjs`, `site/main.tsx`) already makes 78 pages with Preview (live first story), Installation, Usage and API Reference. Missing: the page never shows the component's Accessibility notes; no page names the WCAG 2.2, HIG or Material 3 guidance it follows; AddTile, DateStamp and MenuLine have no Props section, so their pages have no table.

Call: reuse. The words stay in `docs/components/<Name>.md` (SITE-9 to SITE-11: no per-component prose in site code). Each doc's `## Accessibility` section gains a `Standards:` list, read by the generator and shown under a new last h2, "Accessibility".

## Format (in each component doc)
```
## Accessibility
<the existing prose, unchanged>

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: Buttons

Stories: ...
```
Items are separated by semicolons (criterion names contain commas). WCAG items are "number name" exactly as in WCAG 2.2 (4.1.1 Parsing is obsolete there and is refused). HIG and Material 3 items are page names from the allowed lists in `scripts/a11y-standards.mjs`. A list names the guidance the component is built to, not a conformance claim; device proof (VoiceOver, TalkBack) stays owed where HANDOFF says so. A component with no HIG or Material 3 counterpart names the closest one only where it really applies, and needs at least one of the two.

## Criteria
- A11Y-1 (auto) `accessibilityOf(md)` returns the Accessibility prose without the Standards list and the Stories line; `standardsOf(md)` returns `[{ name, items }]` in doc order; a doc with no Standards list gives `[]`.
- A11Y-2 (auto) `sectionsFor({ props, accessibility })` puts "Accessibility" last when there is prose; the old four-heading cases still hold without it.
- A11Y-3 (auto) Every cited WCAG item is a real WCAG 2.2 criterion with its exact name; every HIG and Material 3 item is on its allowed list; unknown guidance names are refused.
- A11Y-4 (auto) Every page whose doc is not listed in `docs/product/A11Y-NOTES-PENDING.md` has a lead, at least one documented prop, Accessibility prose, a WCAG 2.2 list with at least one item, and an Apple HIG or Material 3 list.
- A11Y-5 (auto) The pending list names only real page docs, each once.
- A11Y-6 (auto, Playwright) A built page shows the Accessibility h2 last, its prose, and each standards line; the rail lists it.
- A11Y-7 (manual) Batch PRs: each rewrites its own pending line to "- Batch N landed." (red) and adds the notes (green); when every line reads landed, no doc is pending.

Not now: pages for ThemeProvider, IconProvider and TabBarSpaceContext (providers with no story; a story first), links out to W3C, Apple or Google pages, deploying (merge to main redeploys; Chase's call after review).

```spec
verdict: ready
bet: a recruiter or Chase opens any component page and sees what it is for, a live example, every prop and the accessibility guidance it follows
step: PR 1 | parser, page section, pending list, first 8 docs | A11Y-1..A11Y-6 green | 1 session
step: PR 2..10 | 8 docs each, pending list shrinks | A11Y-4 green per batch | 1 session each
criterion: A11Y-1 | auto | fixture doc -> prose without Standards or Stories; 3 standards groups in order
criterion: A11Y-2 | auto | accessibility prose -> 5 headings, Accessibility last
criterion: A11Y-3 | auto | "4.1.1 Parsing" -> refused; "2.5.8 Target Size (Minimum)" -> accepted
criterion: A11Y-4 | auto | non-pending page with no Standards -> fail naming it
criterion: A11Y-5 | auto | stale pending name -> fail naming it
criterion: A11Y-6 | auto | built Button page -> Accessibility h2 last with WCAG 2.2 line
touches: site
```
