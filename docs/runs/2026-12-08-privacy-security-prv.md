# privacy-security review: PRV-7 SensitiveField and PRV-8 scrubForLog (commit 4e10c47)

Date: 2026-12-08. Read-only review (no src edits). Standards: OWASP MASVS-STORAGE-2, MASVS-PRIVACY-1, MASTG. Method: read the code, then ran scrubForLog on about 60 hostile inputs (esbuild build, node) and 9 timing inputs.

Verdict: SAFE TO MERGE after PS-R1 and PS-R2 (wording) are taken; PS-R3 to PS-R5 are real gaps in scrubbing and need a failing test each before the "safe to log" story is used by Hearth. Nothing here leaks data by itself: the code never logs, never throws, and fails closed.

## Findings

PS-R1 (P1) Docs overstate keyboard protection. SensitiveField.md says "text the keyboard must not learn" and spec says autocorrect off. RN has no flag that stops Android IME personalised learning (no `flagNoPersonalizedLearning` via privateImeOptions in RN TextInput); iOS only excludes secure fields and autocorrect-off fields from the cache, and `private` and `code` are neither secure nor guaranteed. Reword to "turns off autocorrect and spellcheck; the keyboard may still learn on some Android keyboards; use kind=password (masked) for anything that must not be cached". Standard: MASVS-STORAGE-2, MASTG-TEST keyboard cache.

PS-R2 (P1) "logging off" and "never logs" are claims about the caller. Field spreads `...rest`, so a caller can pass `accessibilityLabel`, `accessibilityValue`, `placeholder`, `onChangeText` and put the value there; the doc line "The value is never placed in an accessibility label, hint or value" is true only of the component's own code. Reword to "SensitiveField itself never logs or echoes the value". Also the doc says "at least 44 pt tall" while the studio rule is 48 pt (Field uses minTarget+12); make the number match.

PS-R3 (P1) scrubForLog key list is too narrow for the claim "in objects, the value of any key whose name contains ...". Verified NOT redacted: apiKey, api_key, x-api-key, passwd, pwd, pin, otp, code, credential, session/sessionId, jwt, private_key, refresh, ssn, lat/gps. Only password, token, secret, authorization, cookie match. Add: key, passwd, pwd, pin, otp, credential, session, jwt, auth, ssn, and location names; or invert to an allowlist for anything the library logs. Standard: MASVS-STORAGE-2.

PS-R4 (P1) String patterns miss common secret shapes (all verified unredacted): `password=hunter2` and `secret: foo` in free text and error messages; URL query `?access_token=...&code=...`; `Authorization: Basic ...`; `sk-ant-...` and `ghp_...` provider keys (ghp_ is half-eaten by the digit rule, the letters stay); a JWT with two segments only; JWT or email after percent-encoding (`%40`, `%2E`) or HTML entity (`&#64;`) or fullwidth `＠`. Digits split by space or dash (a card number, a social security number or a phone number written with spaces, dashes or brackets) are kept because only runs of 9+ digits match, and fullwidth digits are kept. Add key=value and query-param rules, Basic, common key prefixes, and a note in scrub.md listing these as known misses. The doc already says "pattern filter"; the gap is that its "What it removes" list reads as complete.

PS-R5 (P2) Shapes: Map with object keys logs `"[object Object]"` (fine) but a Map key that is a sensitive string works; Symbol-keyed object properties are skipped (safe). Typed arrays, Buffer and boxed String serialise element by element (`{"0":112,...}`): a Buffer or Uint8Array holding a secret is logged as byte values, which no pattern catches. Treat ArrayBuffer views as `[binary N bytes]`. Error `stack` is dropped (good); AggregateError `errors` are dropped (safe, but silently). Inherited and getter properties are skipped (safe).

PS-R6 (P2) Resource bounds. ReDoS: none; emails use a linear scan and the regexes are linear (tested 1e5 to 1e6 character strings with `@`, `Bearer`, `eyJ`, digits: all under 30 ms; DAG of shared objects capped by MAX_NODES). But output size is unbounded: 4000 strings of 1000 chars gave a 4 MB result. Add a max string length and total output cap (log forwarding can be a DoS and a retention risk).

PS-R7 (P2) Number path: `scrubString(String(n))` turns `0.1234567890123` into `0.[redacted]` and any 9+ digit id or timestamp (Date.now) into a marker: fails safe, but logs lose timestamps. Accept and document.

## Checked and fine
- SensitiveField: `...quiet` and `autoCapitalize` and `secureTextEntry` come after `{...rest}`, so callers cannot re-enable autocorrect, spellcheck, masking or caps; `private` forces autofill off (`importantForAutofill=no`, `autoComplete=off`, `textContentType=none`); password and code keep password-manager and OTP hints (right for MASVS; documented sign-up override to new-password works because hints precede rest). Unknown kind falls to `private` (safe direction, but a caller who mistypes `kind="pasword"` gets an unmasked box: consider failing to masked instead). Note TypeScript prevents this only at compile time.
- scrubForLog never throws (Proxy with throwing ownKeys returned `[unscrubbable]`), handles circular and depth, redacts sensitive keys inside Map, Error extra props, Error cause, null-prototype objects.

## Required now vs scheduled
Required now: PS-R1, PS-R2 (claims must match code). PS-R3, PS-R4 before Hearth adopts scrubForLog (Phase C done line). Scheduled: PS-R5 to PS-R7 with the device spike; the real-phone keyboard-cache check (MASTG) belongs to the Phase C spike. Needs Chase: none.
