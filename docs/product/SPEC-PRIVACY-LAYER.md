# SPEC-PRIVACY-LAYER: private by default (PRV)

Status: PLAN, not approved. Nothing is built until Chase approves (Dec 8).

## Position (Dec 8, after comparing peers)
Peers (shadcn, Reusables, Tamagui, gluestack) ship no privacy layer, so this is a differentiator, not the headline: adoption comes from the one-command install and the agent front door (showcase plan). Privacy is agent-native from day one: each component's privacy label lives in the same manifest that feeds llms.txt, the MCP server and the docs site, so an agent can ask "which components touch camera or location?" and get a true answer. Scheduled after week one, except the label-in-manifest piece, which rides on showcase step 3 (PRV-6 plus a drift test). Screen and capture protection wraps existing libraries (expo-screen-capture), it does not outbuild them. Phase 3 stays experimental: it can hurt screen-reader users; our labels, roles and 48 pt targets are the safer agent-friendly story.

## Goal
A product built from Building Blocks leaks less by default than one built by hand: sensitive text never lands in logs, autofill or screenshots; photos leave the phone without their location; and every component says what data it touches. Fits the North Star (impressive to staff PMs and engineers) and Hearth's "nothing leaves without consent" story. Library only: no network, no telemetry (existing hard rule).

## What the repo has today
- `platform/secureSession` (AES-256-GCM sealed session, native and web), `storage`, `random`, `bytes`.
- `Field` takes any TextInput prop, so a developer must remember `secureTextEntry`, autofill and spellcheck settings.
- `ErrorBoundary` already passes only error type and code (PS-R1..R3); one `console.warn` with the error name only.
- Nothing yet for: EXIF stripping, screen-capture or app-switcher protection, log scrubbing, backup exclusion, per-component data labels, SECURITY.md, secret scanning, CodeQL or Dependabot.

## Standards we ground it in
- OWASP MASVS v2.1.0 (latest I could confirm; check mas.owasp.org), especially MASVS-STORAGE, MASVS-PLATFORM and the MASVS-PRIVACY category (PRIVACY-1 minimize access, -2 prevent identification, -3 transparency, -4 user control). Each feature below cites its control.
- Apple privacy manifests: apps and their SDKs must declare required-reason API use in `PrivacyInfo.xcprivacy` or App Store Connect rejects the build.
- Google Play Data safety form: apps declare what they collect and share. (Not re-verified this session; the research check found nothing current, so the Android item is marked "verify before build".)
- Emerging: screen-reading by AI agents and screen recorders. No standard exists yet, so this is labelled experimental and is never called a security boundary.

## Reuse, don't duplicate
The studio security kit already exists (studio-agents `scripts/install-security.sh`, `templates/security`: gitleaks, `privacy-scan.py`, CodeQL, Dependabot, SECURITY.md; audit in pm-tools `docs/security/2026-10-24-audit.md`). Phase 0 installs it here. The new work is only what a component library can add that the kit cannot: runtime behaviour and component-level labels.

## Phases (one PR per item, merge on green)
**Phase 0: gates (small, no new components).** Install the studio security kit here (SECURITY.md, secret scan, privacy scan, CodeQL, Dependabot). Add a `PRIVACY.md` baseline. Add a narrow lint rule that fails `console.*` calls passing a bare identifier or object (string literals and the error type/code pattern ErrorBoundary uses stay allowed; no type-aware linting needed). (MASVS-STORAGE, PRIVACY-3)

**Phase 1: sensitive by default (the core).**
1. `SensitiveField`: password, code, ID or health style input. Sets secure entry where relevant, turns off autocorrect, spellcheck and predictive text, and keeps its value out of logs. Password-manager autofill stays ON for passwords and codes (turning it off pushes people to weaker passwords; OWASP advises against it); autofill is off only for fields that are not credentials. (PLATFORM, PRIVACY-1)
2. `scrubForLog(value)` and a `createReporter` guard: strips values flagged sensitive, emails, tokens and long numbers before anything is logged or sent to an injected error reporter. (STORAGE)
3. `PrivacyShield` / `useScreenPrivacy`: blanks the app-switcher snapshot and blocks screenshots or recording on screens marked sensitive, using the Expo screen-capture API where it exists; web falls back to blurring on tab hide. States plainly what it cannot stop (a second camera). (PLATFORM)
4. Per-component privacy label: each component's manifest entry carries a `privacy` block (touches location? camera? stores? sends?), rendered in its doc and served through llms.txt and the MCP server from the same manifest, with a drift test and a test that a component without one cannot merge. Like an app-store nutrition label. Moves up into showcase step 3. (PRIVACY-3)

**Spike before Phase 2 (one small PR, real phone).** Prove on a real device or real file: screen-capture block, backup exclusion, EXIF strip. Name each native dependency and its owner. Jest mocks only prove wiring, so no doc claims protection until the spike result is recorded.

**Phase 2: data leaving the phone.**
5. `stripPhotoMetadata(bytes)`: re-encode so EXIF, GPS and maker notes are removed, with a fixture proving it. Hearth already does this in app code; per the "nothing generic stays in Hearth" rule it moves here. (PRIVACY-1, -2)
6. Storage presets: `onDeviceOnly` (secure store, excluded from cloud backup) next to today's `kv` and sealed session. (STORAGE)
7. Manifest helpers: generate a `PrivacyInfo.xcprivacy` starter and a Play Data safety worksheet from the per-component labels, so a product starts with a true first draft. Verify the current Play form fields before building. (PRIVACY-3)

**Phase 3: agents reading screens (experimental, decide after Phase 1).**
8. `Redact` wrapper that hides marked content from the accessibility tree and screenshots while visible content stays usable by people. Honest framing: this reduces what automated readers see, it is not a guarantee, and it can hurt screen-reader users, so it needs an accessible alternative (the 7:1 / label contract still applies).

## Done line for Phase 1
Hearth swaps its own sensitive inputs for `SensitiveField` (intake issue on hearth), so there is a real consumer, not just a library.

## Done means (per item)
- Failing test first, then code; qa-tdd runs all suites 3x green.
- Lint, typecheck, tests green; no new runtime dependency without a one-line reason (the screen-capture one needs it).
- Doc page with Do/Don't, accessibility note and its privacy label; a Storybook story.
- privacy-security review with no P0/P1; ux-reviewer on anything a user sees (SensitiveField, shield) including screen-reader behaviour.
- MASVS control cited in the doc and HANDOFF.md updated in the same PR.
- Phase 3 additionally: an accessibility check with a real screen reader before it merges.

## TDD: the failing tests that come first
PRV-1 `SensitiveField` sets secure entry and no autocorrect, and keeps password autofill on. PRV-2 its value never appears in a spied `console` or error report. PRV-3 `scrubForLog` removes email, token and long-number fixtures. PRV-4 lint rule rejects `console.log(value)`. PRV-5 shield activates and releases the screen-capture block on mount and unmount (mocked). PRV-6 a component with no privacy label fails the label test. PRV-7 `stripPhotoMetadata` output has no GPS or EXIF bytes (fixture with location). PRV-8 `onDeviceOnly` writes are marked backup-excluded (mocked). PRV-9 generated manifest matches labels.

## Risks and honest limits
- Screenshot blocking is per-OS and can be bypassed with a second device; we say so in the docs, never "secure".
- Library defaults can't make a product compliant; labels help a team be accurate, they do not replace their own review.
- Redacting for agents can break assistive tech; hence Phase 3 is last and optional.

## Out of scope
Agent-accessibility as a feature and npm publishing (separate ideas).

## Independent review (fresh context, Dec 8): Fix first, all 3 fixes taken
Challenge it raised: a JS library can't enforce screen blocking, backup exclusion or EXIF strip without native modules, and Hearth hasn't confirmed adopting them. Hence the spike and the Hearth done line. Learn: a mocked test proves wiring, not protection.

## Decisions for Chase
Approve Phase 0 plus `SensitiveField` and `scrubForLog` first (smallest, most visible: a field that can't leak). Then the device spike. Hold Phase 2 until the spike and Phase 3 until Phase 1 ships.
