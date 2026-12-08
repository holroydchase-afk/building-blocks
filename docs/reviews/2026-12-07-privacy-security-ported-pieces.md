# Privacy and security review: PinPad, RangeBar, StepScale, FactorMeter, StatusAction

Date: 2026-12-07. Branch claude/project-thread-15wi76. Reviewer: privacy-security. Code was read, not edited.
Standards: OWASP MASVS L2 (STORAGE, PLATFORM, CODE), ASVS L2 V8 (data protection), library hard rules (no network, no telemetry, public repo).

## Verdict: PASS (no P0, no P1)

## Checks
- No network: no fetch, XMLHttpRequest, WebSocket or URL in the five components, their `_internal` math, stories or docs. PASS.
- No new dependency: `git diff origin/main -- package.json package-lock.json` is empty. Imports are react, react-native and in-repo modules only. PASS.
- PinPad (MASVS-STORAGE, PLATFORM):
  - No TextInput, so no OS keyboard, paste, autofill or suggestions. No Clipboard, storage, console or logging call. Value is held only by the caller (controlled).
  - `secure` defaults to true: dots draw no digit. The dots row is the one spoken element and says only "label, n of N digits typed" (pinStatus never says a digit). Dot children are hidden from readers. testIDs are `-dot-<index>`, `-key-<digit>`: fixed layout names, never the typed value. Tests PP-1.6 assert no typed digit in any prop of the dots subtree.
  - Key labels are the digit of the key pressed, not the secret.
  - onComplete fires once, on the press that fills the pad, never on render.
  - `sanitizePin` drops non-digits and over-length input.
- RangeBar, StepScale, FactorMeter, StatusAction: pure display or callback components, no storage or logging. Spoken and test strings come only from caller props.
- Public-safe: grep of the five docs, spec, stories and llms.txt for product words (Hearth, family, grandparent, photo), emails, phones, URLs and console calls finds nothing. Story data is generic. SPDX MIT headers present. Only the licence copyright name appears, as the hard rules allow.

## Findings
- PS-PP-R1 (P2): `secure={false}` draws digits on screen (screen-recording or shoulder-surfing exposure). It is opt-in and documented, but the doc does not say it is for non-secret codes only. Fix: add one line to docs/components/PinPad.md. Scheduled, no test needed (docs).
- PS-PP-R2 (P2): PinPad has no attempt limit or lockout. This is the caller's job, and the doc says "Don't log or store" but not "rate-limit". Fix: add a doc line telling callers to throttle attempts and keep the value out of crash reports and state-persistence tools. Standard: MASVS-AUTH.
- PS-PP-R3 (P2, accepted): the polite live region announces the digit count on each press. This leaks only length, which the visible dots already show. Accepted.

## Gate
Required-now items met. Scheduled: R1 and R2 doc lines before the next npm publish (publish still waits for Chase's go). Safe to ship to the next people: YES.
