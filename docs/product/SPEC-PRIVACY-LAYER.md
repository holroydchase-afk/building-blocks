# SPEC-PRIVACY-LAYER: privacy by construction (PRV)

Status: PLAN v2 (Dec 8), not approved. Nothing is built until Chase approves.

## Scope call (Chase, Dec 8: yes, narrow start)
Label only components that touch real data (fields, photo, camera, location, storage, anything that leaves the device); a component with no entry means none, and a test lists the data-touching ones so none is missed. The ledger scans product code for the same few sensitive APIs (location, camera, contacts, network). Stop rule: if the Hearth ledger prototype tells us nothing Hearth did not already know, we stop after Phase C. Adjacent tools exist (Privado, Fides, store forms); our gap is components plus agent protocol, unproven.

## The idea in one line
A PM (or an agent) says "add a button here" and the library already knows what data that implies. Every component declares what it touches, the app keeps a running privacy ledger, and a build gate fails when a change adds data nobody declared. Privacy stops being a review at the end and becomes a default at the start.

## Why this is a moat, not a feature
Peers (shadcn, Reusables, Tamagui, gluestack) ship no privacy layer. Anyone can copy a `SensitiveField`. Nobody gets the **contract, the ledger, the gate and the agent protocol** without building the whole system and its vocabulary. We would also be first to put data facts where agents read them (manifest, llms.txt, MCP). Chase's reason, in his words: as a PM, "add a button here" should not mean running test and feedback cycles to find out which data you need at scale.

## What the repo has today
`platform/secureSession` (sealed session), `storage`, `random`, `bytes`; `ErrorBoundary` passes only error type and code. Nothing for: privacy contracts, telemetry, consent, EXIF stripping, screen protection, log scrubbing, SECURITY.md or secret scanning.

## Standards
OWASP MASVS v2.1.0 (STORAGE, PLATFORM, PRIVACY-1 minimize, -2 no identification, -3 transparency, -4 user control). Apple privacy manifests (required-reason APIs, declared in `PrivacyInfo.xcprivacy`). Google Play Data safety (verify current fields before building). The contract vocabulary reuses Apple's and Google's data-type names so output maps directly to both store forms.

## The five pieces
1. **Privacy contract (the label).** Each component's manifest entry has a `privacy` block from a closed vocabulary: data types touched (none, text input, photo, location, contacts...), purpose, stays on device or leaves, retention, consent needed. A test fails any component without one. Served through llms.txt and the MCP server from the same manifest, with a drift test.
2. **Privacy ledger and diff.** `bb privacy` scans an app, adds up the contracts of the components it uses, and also flags direct imports of native and network APIs in product code (expo-location, camera, contacts, fetch), since most real data use lives there. It prints what the app collects. In a PR it prints a diff: "this change adds: location (purpose: map)". Output also fills the Apple and Play form drafts. CI gate: undeclared data use, or an added data type without a recorded purpose, fails the build.
3. **Data-minimal measurement (declare now, runtime later).** Phase B ships only the declared event catalogue and the agent's pick-the-smallest rule, as ledger entries. The runtime `track()` and `ConsentGate` wait under Later until a second product asks for metrics. Design intent: The PM's real need is metrics at scale without personal data. A typed `track()` with a fixed event catalogue: event names and coarse buckets only, no free text, no IDs, enforced by types and a scrub test. On-device aggregation by default; the library makes no network calls, a product injects its own sink (existing rule). A `ConsentGate` component for anything above the default. An agent proposing a feature must pick from this catalogue or declare a new event, so "what data do we need" is answered at build time with the smallest option.
4. **Agent protocol.** AGENT.md rule plus an MCP tool `privacy_plan`: when a requested change needs data, the agent returns the minimal option first (on-device, then aggregate, then identified) and asks the PM one tap, instead of silently collecting. Agents can also ask "which components touch camera or location?" and get a true answer.
5. **Safe primitives.** `SensitiveField` (autocorrect, spellcheck and logging off; password-manager autofill stays on for credentials), `scrubForLog`, photo metadata stripping (moves from Hearth), `onDeviceOnly` storage preset, screen and app-switcher protection wrapping `expo-screen-capture`. "Hide from AI screen readers" stays experimental: it can hurt screen-reader users; our labels, roles and 48 pt targets are the safer agent story.

## Phases (one PR per item, merge on green)
- **Phase A: contract (rides on showcase step 3).** Piece 1 plus the security kit (studio-agents `install-security.sh`: gitleaks, privacy scan, CodeQL, Dependabot, SECURITY.md) plus a narrow log lint (bare identifiers and objects fail; string literals and ErrorBoundary's type/code pattern pass).
- **Phase B: ledger, gate, declared data needs.** Piece 2 and the declaration half of piece 3. Before building, prototype the ledger against Hearth and compare with its real data map and PrivacyInfo; record what it caught and missed (recall on Hearth's known data types). This is the moat, and it only counts once Hearth shows it told us something new.
- **Later (trigger: a second product asks for metrics):** runtime `track()` and `ConsentGate`.
- **Phase C: agent protocol and primitives.** Pieces 4 and 5, starting with `SensitiveField` and `scrubForLog`. Before any native claim (screen block, backup exclusion, EXIF strip), a one-PR real-phone spike names each native dependency and its on-device result; mocks only prove wiring.
- **Phase D (optional):** screen-reader-safe agent redaction, after an accessibility check with a real screen reader.

## Done means
- Failing test first; qa-tdd all suites 3x green; lint, typecheck, tests green.
- Each item has a doc page, a Storybook story where visible, and its contract; the MASVS control is cited; HANDOFF.md updated in the same PR.
- privacy-security review no P0/P1; ux-reviewer on anything a user sees, including screen-reader behaviour.
- Moat proof for Phase B: a recorded run where an agent adds a camera feature to a sample app, the ledger diff shows the new data type, and the gate fails until a purpose is declared.
- Real consumer: Hearth swaps its sensitive inputs and photo stripping for ours (intake issue on hearth).
- No new runtime dependency without a one-line reason; no network or telemetry in the library.

## Failing tests that come first
PRV-1 component without a privacy contract fails. PRV-2 contract vocabulary maps to Apple and Play names. PRV-3 ledger sums contracts for a sample app. PRV-4 diff reports an added data type, and the gate fails without a purpose or on a raw expo-location import in product code. PRV-5 declared event catalogue rejects free-text and ID fields and unknown events. PRV-6 contract appears in llms.txt and the MCP output (drift test). PRV-7 `SensitiveField` sets secure entry, no autocorrect, keeps password autofill, value absent from a spied console. PRV-8 `scrubForLog` removes email, token and long-number fixtures. PRV-9 photo strip leaves no GPS or EXIF (fixture with location). PRV-10 `onDeviceOnly` is backup-excluded (mocked, then device spike).

## Risks and honest limits
- A label is a declaration, not a proof; the gate checks declared against used, it cannot see everything a product does. Docs say "helps you be accurate", never "compliant".
- Screenshot blocking is per-OS and bypassable by a second camera; never called "secure".
- Over-strict gates annoy adopters: ship the gate as warn-first, fail-on-opt-in.
- Scope is large; Phase A is deliberately small and can stand alone.

## Independent review
v1 (Dec 8, fresh context): Fix first; all three fixes taken (keep password autofill, device spike before native claims, Hearth swap as done line). Its challenge: a JS library cannot enforce native protections, hence the spike. v2 (adds pieces 2 to 4), fresh context: Fix first. Taken: PLN-R1 Hearth ledger prototype before Phase B; PLN-R2 ledger sees raw native/network imports (else no "gate" claim); PLN-R3 partly (runtime track()/ConsentGate moved to Later, the declared data-needs stays because it is Chase's core ask). Its challenge: contracts alone miss most real data use, which lives in product code. Learn: a moat is real only once someone else depends on it.

## Decisions for Chase
Approve Phase A first (contract plus security kit; rides on showcase step 3) and `SensitiveField`. Phase B is the moat and follows once A merges; hold D.
