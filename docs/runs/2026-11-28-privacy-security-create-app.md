# privacy-security run: create-app review (claude/create-app)

Scope: `create-app/index.mjs`, `create-app/template/` (incl. `.github/workflows/ci.yml`), `create-app/template-supabase/`. Read-only review; no code changed. Baseline: `npx jest tests/create-app` 4 suites, 86 tests, all pass.

## Verdict: PASS (no P0, no P1). Seven P2 notes, none blocking this milestone.

## Checked and fine
- CLI: Node built-ins only, no network, no child processes. All inputs validated before anything is written. Target must be missing or an empty real directory; a symlink target is refused (lstat). Files are written with `wx`, so an existing file or symlink at a destination is never overwritten or followed. Relative paths come only from the template tree (no `..`, only the `_gitignore` rename), so nothing is written outside the target.
- Placeholders are substituted in a single pass; JSON values are escaped (`app.json` name verified with control characters).
- Generated CI: top-level `permissions: contents: read`; `security-events: write` only on the CodeQL job; no `pull_request_target`, no secrets, no untrusted expression interpolation. Every action is pinned to a commit SHA.
- gitleaks step: version and SHA-256 are pinned and checked with `sha256sum -c` before extraction. I downloaded `gitleaks_8.21.2_linux_x64.tar.gz` independently and the hash matches `5bc41815...e3ba`. Full history is scanned (`fetch-depth: 0`, `--exit-code 1`, `--redact`).
- Supabase stub: no hard-coded URL or key, no tables or migrations, anon key only, fails with a clear message when unset.
- `building-blocks` URL must be `git+https` with a 40-hex commit or the placeholder; a branch name is rejected.

## Findings
PS-R1 | P2 | OWASP ASVS V1/V14 supply chain | `--building-blocks-url` check accepts credentials in the URL (`git+https://ghp_x:x-oauth-basic@host/r.git#<sha>`, verified) and any host. The token lands in `package.json` and later `package-lock.json` in what is usually a public repo. Fix: reject `@` in the authority; test first.
PS-R2 | P2 | CLI least privilege / output hygiene | `--name` rejects only `\n` and `\r`. ESC and BEL pass (verified: `Evil\x1b[31m...\x1b]0;...` is printed raw to the terminal by the "Created ..." line and written raw into `CLAUDE.md`, `HANDOFF.md`, `README.md`). A hostile name from a pipeline can also carry prompt-injection text into `CLAUDE.md`, which agents obey. Fix: reject all C0/C1 control characters; consider a printable-characters allowlist.
PS-R3 | P2 | Supply chain (dependency confusion) | Default URL points at `github.com/example-org/building-blocks`. A real, claimable owner. Replacing only the SHA (the README says replace both) would install and run lifecycle scripts from whoever owns that org, on dev machines and in CI. The placeholder SHA fails closed today, but the owner does not. Fix: use a non-resolvable placeholder (for example host `invalid.invalid`) so any unedited default cannot fetch anything.
PS-R4 | P2 | Supply chain, SLSA/OWASP A06 | No lockfile ships: CI runs `npm install` with caret ranges (`@supabase/supabase-js ^2.119.2`, dev tools) plus `npx expo-doctor`, and `npm audit` runs against a tree that is resolved fresh each time. Documented in README step 3, so accepted until first install. Also: dependencies on the git package run its `prepare`/install scripts in CI. Scheduled: switch to `npm ci --ignore-scripts` where possible after the lockfile exists, add Dependabot/Renovate for the SHA pins, and verify the three action SHAs resolve to the tags in the comments (I had no GitHub access in this session; unverified).
PS-R5 | P2 | Least privilege in CI | `actions/checkout` keeps the job token in `.git/config` (`persist-credentials` default true) while `npm install` runs third-party lifecycle scripts in the same job. The token is read-only, but add `persist-credentials: false` to the checkouts (all except where gitleaks needs history, which it also does not need credentials for).
PS-R6 | P2 | OWASP MASVS-STORAGE/AUTH, Supabase | Stub calls `createClient(url, key)` with defaults: on web the session lands in plain `localStorage`, and on native there is no storage, so the first fix people reach for is AsyncStorage (plaintext). The library already has a sealed session store. Also `env.ts` accepts `http://` for the Supabase URL and URLs with `user:pass@`, and nothing stops a `service_role` key being put in `EXPO_PUBLIC_SUPABASE_ANON_KEY` (Expo inlines it into the shipped bundle). Fix: pass `auth.storage` from the secure session store, set `detectSessionInUrl: false`, require `https:` for non-localhost, reject a JWT whose `role` claim is `service_role`, and add a comment on `env.ts` that every `EXPO_PUBLIC_*` value is public.
PS-R7 | P2 | Secret hygiene (gitleaks-adjacent) | Generated `.gitignore` has `.env*` (also hides a committable `.env.example`, pushing people to `git add -f`) and omits signing and service files: `*.p8 *.p12 *.pem *.jks *.keystore *.mobileprovision google-services.json GoogleService-Info.plist`. Fix: add them and `!.env.example`.

Lower, accepted: a symlink inside the template would be dereferenced on copy (`readFileSync` follows it; today the template has none, checked with `find -type l`); a failure mid-write leaves a partial folder, with no secrets in it; parent-directory symlinks in the target path are followed (the path is the user's own choice, verified `link/app` writes into `real/app`). Worth a template-symlink refusal and test when convenient.

## Scheduled (not blocking)
- RLS: the stub ships only `supabase/tests/rls/README.md`. When the first migration lands, ship the `templates/supabase` pattern (RLS on every table, `anon` and `authenticated` default grants revoked, `security definer` with `search_path = ''`, an outsider-refused test per policy) and run it in the generated CI. Standard: Supabase checklist in the privacy-security agent. Before the first generated app holds user data.
- `SECURITY.md` in the template and `android.allowBackup: false` in `app.json` (carries over HANDOFF PS-R4 for the library). Before the first app ships to a store.

## Fixed this run
Nothing (read-only by instruction). Each P2 needs a failing test first when taken (`tests/create-app/review.test.ts` is the home).

```findings
verdict: Needs changes
score: 8/10
PS-R1 | P2 | ASVS V14 | index.mjs URL_RE | Credentials and any host accepted in --building-blocks-url | Reject userinfo in the URL authority
PS-R2 | P2 | CLI output | index.mjs resolveOptions | Control characters in --name reach terminal and CLAUDE.md | Reject C0/C1 control characters
PS-R3 | P2 | Supply chain | DEFAULT_BUILDING_BLOCKS_URL | Claimable example-org owner could serve code if only the SHA is edited | Use a non-resolvable placeholder host
PS-R4 | P2 | Supply chain | template ci.yml | Unlocked installs, lifecycle scripts, action SHAs unverified here | Lockfile then npm ci --ignore-scripts; Dependabot; verify SHAs
PS-R5 | P2 | CI least privilege | template ci.yml checkouts | Token persisted next to npm install scripts | persist-credentials: false
PS-R6 | P2 | MASVS-STORAGE | template-supabase src | Default session storage, http and service_role key accepted | Secure session store, https only, reject service_role JWT
PS-R7 | P2 | Secret hygiene | template _gitignore | Signing and service files not ignored; .env.example hidden | Add patterns and !.env.example
```

```agentrun
date: 2026-11-28
agent: privacy-security
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: privacy and security review of create-app
tool: agent-memory | ok | not run, no past findings checked
verdict: needs-changes
findings: 7
p0: 0
artifact: docs/runs/2026-11-28-privacy-security-create-app.md
escalated: no
```
