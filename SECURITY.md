# Security

Building Blocks is a library; it has no server, accounts or telemetry. It does keep sign-in sessions and queued files on a phone or browser, so storage mistakes matter.

## Report a problem
Use GitHub's private vulnerability reporting: the repository's **Security** tab, then **Report a vulnerability**. Please do not open a public issue for a security problem. You will get a first reply within a week.

## What is checked on every pull request
- Secret scan over the full git history (gitleaks).
- `npm audit` of production dependencies, failing on high and above.
- CodeQL for JavaScript/TypeScript and for the workflows.
- Personal-data check on the source (`scripts/check-private.mjs`).
- Workflow actions are pinned to full commit SHAs; Dependabot proposes updates weekly.

## What the library promises
- `/platform` secure session: AES-256-GCM, a fresh nonce per write, a key per item kept in the Keychain or Keystore (phone) or a non-extractable WebCrypto key (web). See `docs/platform/secureSession.md` for what this does not protect against.
- No network calls and no analytics in the library or its stories.
