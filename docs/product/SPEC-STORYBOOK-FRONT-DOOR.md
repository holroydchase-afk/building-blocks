# SPEC-STORYBOOK-FRONT-DOOR: the hosted Storybook is the front door

Goal (Chase, Dec 4): the Storybook at chaseholroyd.com/building-blocks/ opens like a standard component library: Introduction first, Getting started second, working search. Portfolio style (white, ink, emerald) is theming and belongs to PR 110 (`.storybook/manager.ts`); this spec never touches that file.
Rejected by Chase: a custom front page. Everything here lives inside Storybook.
Goal fit: a visitor can install and render a first screen without leaving the catalog. Evidence is the tests below, not a metric.
Call: reuse Storybook's built-in docs (MDX) and sidebar search. Build no page, no component, no plugin.
Source of truth for text: `docs/GETTING-STARTED.md` (current tag `v0.2.0`). The MDX copies it; it does not invent claims.
Stop rule: no product words in `src/docs/` (CLAUDE.md hard rule: grep `hearth|family|photo|grandparent`), no network, no telemetry.

## Pages

- SB-1 `src/docs/Introduction.mdx` has `<Meta title="Introduction" />`. Then it shows the text "Building Blocks", one promise line (accessible React Native components, a theme and app layers, MIT), the line `npm install github:holroydchase-afk/building-blocks#v0.2.0`, and links to the GitHub repo, to Getting started and to the Native components. (auto, file read)
- SB-2 The tag in the Introduction and Getting started install lines equals the tag in `docs/GETTING-STARTED.md`. Given the doc says `#v0.3.0`, then the test fails until both MDX files say it too. (auto)
- SB-3 `src/docs/GettingStarted.mdx` has `<Meta title="Getting started" />` and four parts: install with the peers note, a minimal `ThemeProvider` plus `Screen` example copied from `docs/GETTING-STARTED.md` section 2, the "pick your layers" table (one row for each of `/native`, `/platform`, `/app-kit`, `/media`, `/crypto`, `/media-cache`, `/upload`, `/messenger`, `/chat`, `/visibility`), and the create-app line with the same tag. (auto)
- SB-4 Words: both MDX files contain no match for `/hearth|family|photo|grandparent|component library/i`. Given the file says "Hearth", then the test fails. (auto)
- SB-5 Truth: the MDX says Building Blocks is not on npm and installs from GitHub; it states no download, star, user or test count. (auto: required phrase `not on npm`, forbidden `/\d+\s*(downloads|stars|users)/i`)

## Sidebar and search

- SB-6 `.storybook/main.ts` `stories` includes `../src/**/*.mdx` and still includes `*.stories`. Given an MDX file in `src/docs/`, then Storybook lists it. (auto)
- SB-7 `.storybook/preview.tsx` sets `parameters.options.storySort.order` to `['Introduction', 'Getting started', 'Native', 'Chat']` followed by `'*'`, so every other group follows. (auto, file read)
- SB-8 Search stays on: `.storybook/manager.ts` and `main.ts` contain no `showSearch: false` and no `sidebar` override that removes search. (auto, read only; manager.ts is not edited)
- SB-9 The Introduction has a hint that Ctrl/Cmd+K jumps to search (corrected Dec 4: the first draft said `/`, but the built Storybook binds Ctrl/Cmd+K and `/` does nothing). The test checks the page says it. (auto)

## Built check

- SB-10 After `npm run build-storybook`, `storybook-static/index.json` has entries whose first two keys are `introduction--docs` and `getting-started--docs`, then `native-` entries before any other group. Given the sort is removed, then this fails. (auto: `scripts/tests/storybook-front-door.test.mjs`; skips with a message when `storybook-static/` is absent, runs in the Storybook CI job)
- SB-11 The build log has no MDX compile error and `index.json` still lists every previous story id (count not lower than on `main`). (auto)
- SB-12 Open `/building-blocks/` at 360px by 640px after deploy: the first screen is Introduction, the install line shows without sideways scroll, and the page is at most 3 screens tall. (manual, Chase, after the deploy go)
- SB-13 Empty and missing input: given `src/docs/` has no MDX file or `index.json` lacks either docs entry, then the test fails with 0 entries found, never passes quietly. (auto)
- SB-14 Claim parity: every command in the two pages is a line also in `docs/GETTING-STARTED.md`; given a command only in the MDX, then the test fails. Quickstart commands are run by a person against the v0.2.0 tag before the deploy go (manual).

## Done means (three states)

1. Merged: tests green 3x; PR 110 merged or rebased first so the theme and the sort do not collide.
2. Deployed: Pages run finished. Needs Chase's go (hard rule: deploying Storybook publicly waits for Chase).
3. Checked: SB-12 recorded in `HANDOFF.md`. Until then `README.md` and the portfolio card may not say the front door is live.
Rollback: revert the merge commit and let Pages redeploy; the old catalog returns, nothing else changes.
Stale after the change: `docs/GETTING-STARTED.md` line 56 (add "or the hosted Storybook"), `HANDOFF.md` status line.

## Next step and owners

- qa-tdd, next session: write the failing tests for SB-1..SB-11 (red). Then engineer builds the two MDX files and the two config edits. Then ux-reviewer reads both pages on a phone, then positioning checks the one-line promise.
- Not now: custom front page, new components, search plugins, manager.ts, workflow changes, a version bump.

```spec
verdict: ready
bet: A visitor to the hosted Storybook reaches install steps and a first screen in the catalog itself; it worked when the built index lists Introduction and Getting started first and Chase confirms on a phone
step: M1.1 | Failing tests for SB-1..SB-11 | red for the right reason | 0.5 session
step: M1.2 | Two MDX pages, stories glob, storySort | SB-1..SB-9 green | 0.5 session
step: M1.3 | Built Storybook index check | SB-10 and SB-11 green 3x | 0.5 session
step: M1.4 | Deploy then phone check | SB-12 recorded in HANDOFF | 0.5 session
criterion: SB-1 | auto | Given Introduction.mdx, then the title is "Introduction" and the install line is present
criterion: SB-2 | auto | Given GETTING-STARTED.md says v0.3.0, then the MDX test fails until both pages say "v0.3.0"
criterion: SB-4 | auto | Given an MDX file says "Hearth", then the test fails with 1 match
criterion: SB-7 | auto | Given preview.tsx, then storySort order starts "Introduction", "Getting started"
criterion: SB-10 | auto | Given the built index.json, then the first two keys are "introduction--docs" and "getting-started--docs"
criterion: SB-13 | auto | Given an empty src/docs with none of the MDX files, then the test reports 0 entries and fails
criterion: SB-14 | auto | Given a quickstart command only in the MDX and missing from GETTING-STARTED.md, then the test fails; every quickstart command exits 0 on the v0.2.0 tag
criterion: SB-12 | manual | Open the live page on a phone -> the first screen is "Introduction"
cut: Custom front page | Chase rejected it
cut: Theming | PR 110 owns manager.ts
risk: PR 110 and this change collide on the sidebar or preview | M1.3
risk: Install tag drifts from the Getting started doc | SB-2
decision: Deploy the Storybook publicly after merge | go once SB-10 is green
handoff: qa-tdd | failing tests for SB-1..SB-11 | red for the right reason
handoff: engineer | MDX pages and config edits | SB-1..SB-11 green 3x
handoff: ux-reviewer | read both pages on a phone | no P0 or P1
lane: ui
touches: live
```
