# qa-tdd run: A11Y-AXE, axe-core in a real browser over the docs site (light, dark, contrast)

Branch duet/a11y-browser, start commit 6e7d6ed3944785445299c98bae8b61af99ac984a (the #185 merge). Ticket A11Y-AXE from the main session's brief.

## Cycle
- Red first, 47d6e1e `[qa:red A11Y-AXE]`: scripts/tests/site-axe-check.test.mjs, A11Y-AXE-1..23. Red run: 16 failed (script missing, no CI job, no README section, no npm script), 7 skipped (no Chromium).
- Fix, 7ade11c `[qa:fix A11Y-AXE]`: scripts/site-axe-check.mjs, the a11y-browser job in .github/workflows/ci.yml, npm script check-site-a11y, README "Accessibility checks in a browser". No test file touched.
- Post-build, e6038ca `[qa:post]`: scripts/tests/site-axe-check-post.test.mjs A11Y-AXE-30..41 and scripts/tests/site-axe-fakepage.mjs (a jsdom stand-in for Playwright's page, so scanMode's branches run without Chromium).
- BUG-1 red 6047e0a (A11Y-AXE-42 on the stand-in, A11Y-AXE-24 in a real browser): an empty preview was reported ok. Fix ac1ea4a `[qa:fix BUG-1]`: previewIsEmpty, page-error "empty preview".
- qa-cycle verify --base 6e7d6ed: exit 0. Ledger: post 12, red and fixed A11Y-AXE and BUG-1, untagged 0.

TARGET_SLUGS (35), from `git diff --stat 8086107^1 6e7d6ed -- src/native` (8086107 is the #177 merge): every changed components/<Name>.tsx plus every kit.tsx export whose code changed (AvatarTile, BottomSheet, Button, Chip, Choice, IconButton, ImageTile, ListRow, Loading, MenuRow, Screen); the two _internal files are used only by listed components. All 35 are site pages (A11Y-AXE-5).

## Runs
- npm run typecheck, STUDIO_LINT_STRICT=1 npm run lint: clean.
- jest x3 (qa-run3): 14467/0 x3, green.
- axe suites x3 (qa-run3): 28/1 x3, red on A11Y-AXE-22 only (QA-R1); 8 browser cases skipped each run.
- npm run test:scripts once: 308 pass, 1 fail (A11Y-AXE-22), 151 skipped, 2 todo. The known CL-5 shallow-clone failures did not show this run.
- Not run: any real browser case (no Chromium here, it cannot be downloaded) and the real 35-page sweep; CI's a11y-browser job is the first real run.

Boundaries covered: 0 pages (default and --all), a missing slug alone and among found pages, usage errors (no folder, two folders, unknown flag, --slugs empty or with no value, --slugs with --all), slugs with path walking, upper case and repeats, 0, 1 and 2 nodes in a FAIL line, nested frame and shadow targets, a 300-character target, a blank or multi-line error, no preview box, an empty preview, a hidden closed control, a closed control outside the preview, a load failure, a click failure, a reload after the click. Not covered: a real browser's forced-colors rendering, colour contrast, phone width, 200% text.

## Findings
QA-R1 | P1 | package.json, package-lock.json | axe-core not added as an explicit devDependency: the --package-lock-only --offline install needs the registry (ENOTCACHED), so it was not done; A11Y-AXE-22 fails and the CI checks job (npm test) will be red until it is added | scripts/tests/site-axe-check.test.mjs
QA-R2 | P1 | .github/workflows/ci.yml a11y-browser | the 8 real-browser cases (A11Y-AXE-14..20, 24) and the real 35-page sweep never ran (no Chromium here); first evidence is CI, and real violations on target pages would turn the job red | scripts/tests/site-axe-check.test.mjs
QA-R3 | P2 | scripts/site-axe-check.mjs open state | only the first visible aria-expanded="false" control in the preview is opened; other controls, nested menus, focus order, keyboard and Escape are not checked | none
QA-R4 | P2 | scripts/site-axe-check.mjs MODES | contrast is the light page under forced colors; dark plus forced colors, prefers-contrast alone, phone width 390 and 200% text are not scanned (viewport 1280 x 900) | none
QA-R5 | P2 | scripts/site-axe-check.mjs | uncaught page errors and console errors do not fail the sweep (only errors that stop a scan); check-site-render catches them but is not run in CI | none
QA-R6 | P2 | scripts/site-axe-check.mjs settle | fixed 400 ms settle after load and after the click; a longer animation could make a scan flaky; the 3x CI sweep is the only guard | none
QA-R7 | P2 | scripts/tests/site-axe-fakepage.mjs | the scanMode flow is proven on a jsdom stand-in (no layout, no colour contrast), not Chromium; emulateMedia and click behaviour rest on CI | scripts/tests/site-axe-check-post.test.mjs
QA-R8 | P2 | README.md Commands | no CONTRIBUTING.md exists and site-render-check is documented only in HANDOFF and the spec, so the section went into README; placement is positioning's call | none
QA-R9 | P2 | scripts/site-axe-check.mjs previewIsEmpty | BUG-1 fixed (an empty preview passed as ok); the emptiness rule is a heuristic, so a preview of only CSS-drawn shapes with no role or label would FAIL as empty | scripts/tests/site-axe-check-post.test.mjs

Miss (recorded here instead of qa-cycle miss add, per the brief): pattern `empty-scope-false-green`: the first build reported a scan of an empty preview as ok; caught post-build by asking "what does a scan of nothing print".

```agentrun
date: 2026-12-16
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: A11Y-AXE, axe-core in headless Chromium over the docs site pages PRs 177-185 changed, in light, dark and contrast, test-first on duet/a11y-browser
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked axe, accessibility, browser, playwright: earlier findings that browser cases skip without Chromium (site-a11y-notes QA-R1/R2, site-shots); nothing covered an axe sweep
tool: Bash | ok | red run 16 failed 7 skipped; BUG-1 red on the jsdom stand-in
tool: qa-run3 | ok | jest 14467/0 x3; axe suites 28/1 x3 (A11Y-AXE-22, QA-R1)
tool: qa-cycle | ok | verify --base 6e7d6ed exit 0
tool: Bash | ok | typecheck and lint clean; test:scripts 308 pass 1 fail (A11Y-AXE-22)
tool: Bash | failed | npm install --save-dev axe-core@4.14.1 --package-lock-only --ignore-scripts --offline: ENOTCACHED, needs the registry; stopped as briefed
tool: check-qa-report | ok | the qa block
tool: agent-guard | ok | cost
tool: check-agent-run | ok | this run log
verdict: red
findings: 9
p0: 0
artifact: scripts/site-axe-check.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
