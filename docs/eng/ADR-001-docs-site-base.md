# ADR-001: the docs site base (SITE-7)

Status: decided by the architect, Dec 4, for Chase to review. Spec: `docs/product/SPEC-SITE-REUSABLES.md` PR 3.

## Question
Which base gets closest to React Native Reusables' component pages: (a) Storybook 10 with a custom docs page and a restyled manager, or (b) a separate static docs site that renders our components through react-native-web and deploys to the same Pages path?

## What Reusables runs on
Its `apps/docs` is Next.js 15 with Fumadocs 14, Tailwind and react-native-web (checked Dec 4 in its public `apps/docs/package.json`). The chrome is plain HTML and CSS; only the preview is React Native. We copy that split, not the stack: Next and Fumadocs are a rung up and on STACK.md's "Don't add" spirit, while Vite is already the studio's rung for a web page with real logic and is already installed here.

## Spike
The Button page both ways, measured at 1886 x 858 against the Reusables accordion page (no Button reference shot exists; the page layout is the same on every component). Side-by-sides (outside the repo): `/mnt/project-files/bb-feedback/shots/spike-a-*` and `spike-b-*`.

| SITE target | Reusables | (a) Storybook | (b) static site |
|---|---|---|---|
| Menu width (SITE-12) | 255 | 230 (`navSize` not honoured), Storybook tree look, file icons, root caps | 255 |
| Menu groups, one line each (SITE-11) | Getting started, Blocks, Components | Native, Chat, Blocks (title roots); stories hidden by a filter | Getting started, Blocks, Components |
| Top bar with search (SITE-12) | 48 | none in docs view (search sits in the menu) | 48 |
| Title | 30 px, 600 | 32 px, 700 (addon-docs theme) | 30 px, 600 |
| Content column | 796, x 541 | 1000, x 467 | 796, x 533 |
| Preview box | 450 tall, 1 px, r 8, centred | 498, 1 px, r 4, toolbar strip, content top-left (31 px left, 381 px below) | 450, 1 px, r 8, centred |
| Rail (SITE-13) | x 1620, 1 px line | x 1515, capitalised "ON THIS PAGE", blue active | x 1622, 1 px line |
| Prev/next arrows, Docs/API chips, Preview/Code tabs | yes | none built in (custom blocks needed for each) | yes |
| Usage code | real JSX | `{ render, globals: LIGHT }` (render-function stories show no JSX) | real JSX |
| Dark mode (SITE-14) | page `#050505` | docs iframe stays `rgb(247,247,244)`; the manager theme is fixed at load | page `rgb(5,5,5)` |
| Build | | about 15 s | about 2 s |

(b) is within the +-8 px tolerance on every measured number; (a) misses five of them and would need a forked manager to close the rest.

## Decision
(b): a static Vite site in `site/` (chrome in HTML and CSS, previews are our real components via react-native-web), built with `npm run build-site` into `site-dist/`, base `/building-blocks/` (SITE-8, `scripts/site-base-check.mjs`, tested in `scripts/tests/site-base-check.test.mjs`).

- New dependencies: none. The react-native-web Vite plugin is `@storybook/react-native-web-vite/vite-plugin`, already a dev dependency. Declaring `vite-plugin-rnw` directly fails `npm ci` today (its peer is TypeScript 5; we are on 6).
- Storybook stays as the developer catalog and keeps today's Pages deploy until PR 4 switches `pages.yml` to the site (Storybook could move under `/building-blocks/storybook/`). That switch is a CI/deploy change: architect review in PR 4.
- Cost to undo: delete `site/`, two package scripts, one tsconfig and one lint line; the library is untouched.
- Rung: "web app with real logic" (Vite + strict TypeScript, GitHub Pages). No STACK.md change.

## Known gaps for PR 4
Page data is hand-listed in `site/main.tsx` (PR 4 generates it from stories, docs and props). The preview uses the default palette, so Button is not black and white until the PR 5 `palette` slot. Search and prev/next are visual only. The site imports the `src/native` barrel, so the bundle is 348 kB; split per page if it grows.
