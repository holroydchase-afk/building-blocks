# Plan: align the component site with React Native Reusables

Status: PLAN ONLY, not approved. No build until Chase says go. Source: his feedback F1 to F14 in `site-feedback.md` (Dec 3, 11:08 PM ET).

## The idea, and what is true about it

Chase's guess: the layout everyone shares looks like a Storybook theme. Untested best read: Reusables and Untitled UI are custom docs sites (their own pages, not Storybook), but Storybook can be bent most of the way there. Storybook has a built-in on-page contents rail (`parameters.docs.toc`), stories can be hidden from the sidebar with the `!dev` tag, and the manager theme can switch dark and light. These are from my knowledge of Storybook, not yet tried in this repo, so step 1 proves them first. The Reusables page text could not be fetched (it loads client-side), so headings below come from his screenshots.

## Target (from the screenshots)

1. Left menu: a few high-level groups (Getting started, Blocks, Components), one line per component, no stories listed under a component.
2. One long page per component: title, one sentence, Docs and API links, Preview/Code tabs, preview box, Installation, Usage, API reference when there is one.
3. Right side: "On this page" rail with the active section marked.
4. One site-wide light/dark switch, no Light and Dark stories as separate menu items. Plain black and white. Paper and other themes later.
5. Preview box: component centred or filling the box with even padding on all sides.
6. "Show code" works on every component.

## Steps (each one small PR; each ends with a screenshot sent to Chase)

1. Spike (about an hour): prove on one component (Button) that Storybook can do items 1, 3 and 4. Output: a screenshot beside the Reusables one. Fall back to a custom docs page if it can't.
2. Menu: groups renamed Getting started, Blocks, Components; stories under each component hidden; one docs page per component.
3. Page template: every docs page gets the same order (description, Preview, Installation, Usage, API) from one shared template, not hand-written per component.
4. Preview box: padding and sizing set once for all components.
5. Show code: find which components fail and fix the cause (likely missing story source), with a test that every component has working code.
6. Dark and light: one global switch in the toolbar; remove Dark from the menu; black and white chrome (`.storybook/manager.ts`, today white page, ink text, emerald accent).
7. Later, not now: Platform picker and phone QR (F14), flavour and themes.

## Done means

- Screenshot of Button, Checkbox and Accordion pages next to the Reusables originals, sent to Chase.
- Every component page has Preview, Installation, Usage in the same order; Show code works on all (tested).
- Menu has no more than the three groups plus one line per component.
- Light/dark switch changes the whole site; no Light/Dark menu entries.
- Chase says "ship it" or names one fix.

## Questions that need Chase (one card, in the morning)

- Go on step 1 (the spike) only, or on steps 1 to 6.
- Whether the Easy view story stays a toggle in the toolbar (my default) or goes.

## Not decided or unverified

- What the Native option in Reusables' Platform picker shows (QR, Snack or other). Needs a browser to read the rendered page; asked Chase to tap Allow in the morning.
