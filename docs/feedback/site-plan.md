# Plan: align the component site with React Native Reusables (v2, optimized)

Status: PLAN ONLY, not approved. No build until Chase says go. Source: feedback F1 to F15 in `site-feedback.md`. v2 applies a fresh-context review (PLN-R1..R3, Dec 3, 11:24 PM ET): Fix first.

## Target (from Chase's screenshots)
1. Left menu: Getting started, Blocks, Components; one line per component; no stories listed under it.
2. One long page per component: title, one sentence, Preview/Code, Installation, Usage, API reference when there is one.
3. "On this page" rail with the active section marked.
4. One site-wide light/dark switch, black and white, no Light/Dark menu entries. Paper and themes later.
5. Preview box: component centred with even padding.
6. Show code works on every component.

## The real cost (review challenge)
About 70 component story files and 2 written pages. No Installation or Usage text exists for most components, so the work is mostly content, not Storybook settings. Fix: generate it. Installation is one shared line, Usage comes from the first story's code, API comes from the props table. No hand-written prose per component.

## Steps
0. One-tap choice for Chase first: a Storybook-native look (cheap, close) or a pixel copy of Reusables (a custom docs site, much bigger). Default: Storybook-native.
1. Spike on Button (about 1 hour). It must prove the three risky parts in Storybook 10 with react-native-web: a runtime dark/light switch for the whole site chrome (likely needs a small addon), readable Show code source, and the built-in contents rail. Output: Button in both modes, next to the Reusables screenshot.
2. Four pages end to end (PLN-R3, plus Toast per Chase 11:33 PM): Button, Checkbox, Accordion and Toast (one trigger, fixes B2 stuck buttons) with the new menu (stories hidden, Light/Dark stories removed because the mode switch replaces them), the generated page template (PLN-R2), one live working example per component in the Reusables style (F16: overlays open from a single trigger and dim the page), preview padding (one decorator), contents rail, black and white. One PR. Chase approves them next to Reusables.
3. Roll out to all components, with a test that every docs page in the built index renders code (replaces the screenshot-only check for Show code).
4. Later, not now: Platform picker and phone QR (F14), themes, flavour.

## Done means
- Button, Checkbox, Accordion and Toast screenshots beside the Reusables originals, approved by Chase.
- Every component page has the same sections from one template; the code test passes for all.
- The menu shows only the three groups and one line per component; one switch changes the whole site.
- Chase says "ship it" or names one fix.

## Dropped from v1
- The morning Allow ask to research the Platform picker (F14 is deferred, so it would cost a tap for nothing).
- Separate steps for padding and dark mode (folded into step 2).

## v3 addition: take themes and Easy view out (Chase, Dec 3, 11:39 PM ET)

Chase: "comment out" the theme work and the Easy view work; he would rather have them out of the site and the library, separated entirely. The core is black and white with light and dark only. Plan only.

Facts today: 10 themes (`paper` and 9 fruit) live in `src/native/tokens.ts`; Easy view runs through `tokens.ts`, `theme.ts` and `ThemeProvider.tsx`; the tests check contrast across 40 sets (themes x light/dark x normal/high contrast); Hearth uses Easy view as its opt-in preset (PR 81) and picks a theme. The repo's CLAUDE.md hard rule currently requires both accessibility tiers to be tested for every component, so this changes a written rule (Chase's call, made here).

Two tracks, in this order:

A. Site (part of step 2 above, cheap): the toolbar loses the theme and Easy view switches, no Easy View stories, and the site shows only the core look. Nothing is deleted from the library yet.

B. Library split (its own small track after the site pages are approved):
1. Core keeps one black and white palette, light and dark, plus the phone's Increase Contrast setting (baseline accessibility, kept unless Chase says otherwise). ThemeProvider gets two plug-in points: `palette` (colours) and `preset` (sizes). Defaults are the core ones.
2. Themes move to a separate package, the existing `fruit-palettes` repo being the natural home; it exports palettes that plug into `palette`.
3. Easy view moves out as its own add-on package (like the themes) that plugs into `preset`, so Hearth and the dad app can keep using it.
4. Tests: core checks 4 sets (light and dark, normal and high contrast) at 4.5:1 and 44 pt. The 40-set matrix moves with the themes as a conformance kit: the themes package and Hearth run it against the core components, so nothing loses coverage.
5. Hearth keeps working unchanged: it pins a tagged release, and no tag is cut overnight. This thread does not edit the Hearth repo (Hearth's project owns it); it files an `intake` issue on Hearth describing the switch-over (pm-tools docs/INTAKE.md).
6. Update the CLAUDE.md accessibility rule to the new split in the same PR.

Risks: Hearth breakage (handled by step 5: pinned tag, intake issue), and the dad app's Dad screen, which also uses Easy view.

Overnight go (Chase, Dec 3, 11:39 PM ET): run all of it overnight; small PRs, merge on green, Storybook deploys allowed; no npm publish or tag.

## v4: pixel-perfect, and the second review (Dec 3, 11:41 PM ET)

Chase: "I want it to be the pixel perfect version, similar to Reusables and Untitled." That settles step 0: match their look closely, not just a Storybook skin. Second fresh-context review: Fix first (PLN-R1..R3), all applied below.

What changes:
- The architect picks the base first: (a) Storybook with a fully custom docs page and sidebar, or (b) a separate static docs site (the kind Reusables uses) that renders our stories, deployed to the same Pages path. Chosen by a measured spike, not by guess: build the Button page both ways, screenshot each beside Reusables at the same size, pick the closer one. A new docs framework is a new dependency, so it needs the architect's sign-off.
- Black and white core replaces `paper` as the default look; logged under Decisions to review.

Tonight (stop points after each PR; a green check, not a green suite alone, gates each merge):
1. Track A: remove the theme and Easy view toolbar switches and the Easy View stories. Library unchanged.
2. Add the checks first (PLN-R3): fails when a docs page renders without code, or the toolbar still shows theme or Easy view switches; plus a screenshot script that puts our page and the Reusables reference side by side.
3. Architect plus spike on Button, both bases; pick one.
4. Shared page template (generated Preview, Installation, Usage, API) plus the code-renders test.
5. Checkbox, Accordion and Toast (one trigger each; fixes B2), and the B1 countdown fix.
6. Track B, additive only (PLN-R2): add `palette` and `preset` slots with today's themes and Easy view kept as defaults. No export or test removed tonight.
7. File the Hearth intake issue naming what will change (`THEME_NAMES`, `paletteFor`, `./easy-view`; Hearth pins commit 6b8c07f).

Stop there (PLN-R1): night log ends at "four pages deployed, awaiting Chase". Waits for his eye: rollout to all ~70 components, removing themes and Easy view from the core, the fruit-palettes move, the CLAUDE.md rule rewrite.

Don't interleave unrelated merges: leave dependabot PRs alone tonight.
