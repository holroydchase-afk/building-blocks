# Visual baselines

Screenshots of the 20 most-used components, in light and dark at 390 px, compared with committed images, so an
accidental visual change goes red. Tests: `tests/visual/`.

## What is shot

- The list: `VISUAL_COMPONENTS` in `tests/visual/components.mjs` (20 names). It is the top 20 of
  `node tests/visual/rank-components.mjs` on Dec 20, 2026: how often `src` renders each Native component that has a
  Light and a Dark story, leaving out tests and the component's own story, ties broken by name.
- Each component's `Light` story (light) and `Dark` story (dark), from a built Storybook (`npm run build-storybook`),
  in headless Chromium: window 390 x 844, device scale 1, caret hidden, animations and transitions off, every request
  other than the local static server aborted. The shot is the page from its top, at least one window (844 px) and at most 1600 px tall, so layers drawn outside
  the story root (Modal, BottomSheet) are in it.
- Baselines: `tests/visual/baselines/<Name>-<mode>.png`, for example `Button-dark.png`.

## How a difference is judged

A pixel differs when any colour channel moves by more than 24 (anti-aliasing noise stays under that). A shot fails
when more than 0.1% of its pixels differ, or when its size changed. A missing baseline fails too. On a failure the run
writes the new shot to `actual/` and a diff image (changed pixels in red) to `diff/` under `VISUAL_OUT`.

## Where it runs

Only on the studio's self-hosted Mac, so every baseline comes from the same machine. This repo is public and a
self-hosted runner must never take a public repo's pull requests, so the job lives in the studio's private CI repo as
`mac-bb-browser` (workflow_dispatch only). It checks out this repo read-only at a pinned commit SHA, with no secrets,
builds Storybook and runs the suite. Inputs: `bb_sha` (the commit), `suite` (`visual`, `keyboard` or `all`) and
`update_baselines` (true writes new baselines instead of comparing). Results and images come back as a workflow
artifact.

Anywhere without Chromium or a Storybook build (`npm test`, the cloud sandbox) the browser test skips and prints
`visual: SKIP <reason>`. The parts that need no browser (the list, the PNG reader, the comparison, the skip path) are
VB-0..VB-7 in `tests/visual/visual.test.ts` and run in `npm test`.

## Updating a baseline on purpose

A baseline changes only through the explicit update step; a plain run never writes one.

1. Make the change on a branch and push it.
2. Dispatch `mac-bb-browser` with `bb_sha` = the branch's head commit, `suite` = `visual`, `update_baselines` = true.
   On the Mac this runs `node tests/visual/update-baselines.mjs --out <artifact dir>`, which sets `VISUAL_UPDATE=1`.
3. Download the artifact, look at every image in `baselines/` (light and dark), and commit the ones you meant to
   change into `tests/visual/baselines/` on the same branch. Say in the PR which baselines changed and why.
4. Dispatch again with `update_baselines` = false on the new head commit: it must pass.

To update a few: `node tests/visual/update-baselines.mjs --only Button,Card --out <dir>` (on the Mac).

Rules:
- Keep each image under 150 KB (VB-2 fails a larger one, and any PNG in the folder that is not a listed name and mode).
- Changing the list in `tests/visual/components.mjs` means making the new baselines and deleting the old ones in the
  same PR.
- Never make baselines on another machine: fonts and anti-aliasing differ, and every later run would fail.

## First baselines

The first baselines do not exist yet: this repo's cloud sandbox has no Chromium. They come from the first Mac
dispatch with `update_baselines` = true; until they are committed, a compare run fails on every shot by design.
