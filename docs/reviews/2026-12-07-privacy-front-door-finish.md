# Privacy and security review: front door finish (2026-12-07)

Reviewer: privacy-security. Scope: site/public/front-door/index.html (uncommitted diff), scripts/front-door-parts.mjs, package.json. Standard: OWASP ASVS L2 (V14 config, V5 output handling), repo hard rules (no network, no telemetry, no product words).

Verdict: SAFE TO DEPLOY. No P0 or P1. Two P2 notes, one P3 note, none blocking.

## Checks

| Check | Result |
|---|---|
| CSP present | Meta CSP: default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'. |
| No-network claim | grep for fetch, XMLHttpRequest, WebSocket, sendBeacon, EventSource, import(, http(s):// , external src/href/url(): none. Only src is ./three.min.js; the only href is ../ (Docs). Favicon is data:,. |
| Images | Only data: URLs from canvas (toDataURL); alt is empty on purely decorative previews. |
| localStorage | One key, front-door-choice. Reads and writes inside try/catch. Values written are only 'swarm' or 'machine'; the read value is compared to those literals and never rendered. No personal data. No cookies, sessionStorage or IndexedDB. |
| Clipboard | navigator.clipboard.writeText receives only "import { <names> } from '@holroyd/building-blocks/native';", built from the static parts list. Typed text from the chat box is not included. On failure the same line is shown as button text via textContent. |
| DOM output | innerHTML is only ever assigned '' (clear). All dynamic text uses textContent. Parts JSON is escaped for "<" by the generator. |
| Product words and personal data | grep for Hearth, family, grandparent, photo, names, emails, tokens, keys: only hits are the PasswordField part and demo placeholder you@example.com, both fine. Copyright line names the licensor, as the repo requires. |
| Secrets | None. |
| three.min.js | sha256 9274bbce...1cee identical to HEAD; unchanged. |
| Generator | Reads src/native/index.ts and stories dir; writes only the page file. No child_process, no network, no eval. Regex replacements use function replacers, so no $-pattern injection. package.json change is one script entry (front-door:parts), no new dependency. |

## Findings

- PS-FD2-R1 (P2): CSP allows 'unsafe-inline' for scripts, because the page is one self-contained file. Risk is low (no user-controlled HTML sinks, connect-src 'none'). Accepted for now; scheduled: move the script to a hashed or external file and drop 'unsafe-inline' (ASVS 14.4.x). Also note a meta CSP cannot set frame-ancestors; clickjacking protection would need a host header, which GitHub Pages does not offer. Accepted, nothing sensitive on the page.
- PS-FD2-R2 (P2): machine.html does not exist yet. The page only navigates to it when MACHINE_READY is true (generator sets it from file presence), and the switch is disabled with a visible reason otherwise, so there is no dead link. When machine.html lands it needs its own CSP and no-network review before deploy (same hard rule).
- PS-FD2-R3 (P3): the generator's --index and --page options accept any path, so a local run could overwrite an arbitrary file with the page rewrite. Local developer tool, not run in CI against untrusted input, and the page regexes must match first. Accepted.

## Remaining risks

Fixed: none needed. Accepted: R1, R3. Needs Chase: none. Scheduled: R2 review when machine.html is added.
