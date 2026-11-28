# Handoff: building-blocks
<!-- status
stage: building
goal: building-blocks
milestone: CL-M1
now: PRs 1-3, 8, 10-32 merged (kit gaps batches 1 and 2 landed); this PR: kit gaps batch 3 (ImageTile, Mosaic, mosaic helpers; CL-70..CL-78 green). Other items run in their own threads (fake backend, /chat, create-app, Hearth imports, hardening). /messenger: PR 21 merged; engine moved in from Hearth in PR 32 (MIT, licence finish is Chase's).
next: fake backend pattern, then kit gaps (PhotoTile, Chip, ListRow, SearchField, EmptyState, ErrorState, ScreenHeader, Badge, Row/Stack), parseStored and withTimeout, Hearth import PRs after a re-diff, then the on-device React Native Storybook as a second catalog (issue #17, Chase Nov 28: do not lose track)
waiting_on_chase: []
blockers: []
-->
## Done
- `/media/expo` PR 2 (CL-80, CL-81, CL-95, CL-96): `expoManipulator`, `makePoster`, `pickSome`/`pickMany`/`pickedDurationMs` from the app's seed, MIT. Fixes: QA-R1 output ref released on success and save failure; QA-R2 `makePoster` returns null on the web, never logs; QA-R3 optional `Manipulator.release`, called by the pipeline on success and error. Optional peers `~58.0.0` (dev: manipulator 58.0.16, picker 58.0.10, media-library 58.0.14, video 58.0.14); `expo-media-library/legacy` confirmed in 58. docs/media/expo.md, pick.md. Next: the app deletes its copy in its own PR (2026-11-28).
- `/media` layer PR 1 (core and fixtures; CL-80..CL-102, docs/product/SPEC-MEDIA-LAYER.md), seeded from the app's media code (policy, clean, cleanVideo, pixels, pipeline, prepare, preview, captureDate; test builders under `./media/testing`), MIT. `MediaError(code)`, `MediaSpec`, `sizeOf` and injected `placeholderPoster` replace the product's pieces; jpeg-js 0.4.4 (BSD-3-Clause, in NOTICE) is the one new dependency. Fixes over the seed: QA-R2..R7 (dependency errors never passed on, bad decoder sizes, thumbnail cap, image with no scan, negative duration, poster policy check). Next: PR 2, the Expo adapters (`./media/expo`: expoManipulator, expoPoster, pick; CL-81 peers, CL-95, CL-96); the app deletes its copy in its own PR (INTAKE block to the app repo) (2026-11-28).
- Security review fixes on the `/media` layer (PS-R1..R9, R11, R12; PS-R10 documented as accepted risk in docs/media/clean.md): ICC, JFIF and image tables checked to exact length (verifier has its own second reader, `jpegVerify.ts`); video boxes shape-checked, fragmented movies refused, `wide`/`skip`/`ftyp`/`hdlr`/sample-entry children scrubbed; policy checked at runtime (never keep location, camera, makernote, faces); `MAX_VIDEO_BYTES`; `exif_stripped` is a branded type (2026-11-28).
- Per-item keys and media cache moved in full from Hearth (task C, 2026-11-28): `/crypto` (AES-256-GCM providers, chunked media format) and `/media-cache` (MediaCache with grants, kept ciphertext, key store, video files with abort). Product words are options: `keyPrefix`, `notFound`, a `MediaSource`. mediaStore and videoFiles were already `createFileFolder` and `createBlobUrls`. SPEC-MEDIA-KEYS.md (MK-1..6, MC-1..16).
- Small helpers PR 1 (SH-1..SH-8, docs/product/SPEC-SMALL-HELPERS.md): `/app-kit` suggestEmail, greeting, dayPicker, createDataPrefs, createLastPicks, createArrivalLog + timingReport, with docs pages; committed on the branch, not pushed. PR 2 (push, SH-9..SH-11) is next (2026-11-28).
- Small helpers PR 1 (SH-1..SH-8, docs/product/SPEC-SMALL-HELPERS.md): `/app-kit` suggestEmail, greeting, dayPicker, createDataPrefs, createLastPicks, createArrivalLog + timingReport, with docs pages; committed on the branch, not pushed. PR 2 (SH-9..SH-12): `/platform` createPush and lazy default `push` (pushStatus, register, listenForArrivals, useNotificationTaps; optional peers expo-constants and expo-notifications; docs/platform/push.md), committed on the branch, not pushed (2026-11-28).
- MLS messenger engine moved from Hearth into `/messenger` (intake #24): `Messenger`, noble-only ciphersuite, Relay/Roster/Store, relay SQL template and test, 15 engine tests incl. interop and RFC 9180 vector; deps @noble/curves, @noble/hashes, ts-mls pinned (2026-11-28). The licence of the moved code (was AGPL, headers now MIT per Chase's standing rule) is Chase's to finish later. Not externally audited; SQL tests run by hand with psql.
- `/messenger` (MG-1..MG-14, docs/product/SPEC-MESSENGER-LAYER.md): transport shapes, conversation registry, in-memory fake hub, docs/messenger (2026-11-28).
- On-device Storybook (issue #17, DC-1..DC-8): `.rnstorybook/` + tiny Expo shell (`index.js`, `metro.config.js`, `app.json`) show the same stories on a phone via `npm run storybook:device` in Expo Go; web catalog unchanged. CI bundles it for iOS. Docs: docs/ON-DEVICE-STORYBOOK.md. Phone check (VoiceOver, haptics, keyboard) still to do by a person (2026-11-28).
- /app-kit helpers parseStored(schema) and withTimeout (+TimeoutError, injectable timer), STORE-1..5, TIME-1..5; qa-tdd red then green 3x (2026-11-28). P2 QA-R1 (ms over 2^31-1), QA-R2 (thenable work) open.
- AvatarTile, AddTile, AddCard, DateStamp (CL-24..CL-27) moved over from Hearth's FaceTile, AddTile, AddPhotoCard, PostcardStamp, with product words turned into props (2026-11-28).
- Security CI (intake #7): gitleaks full-history scan, npm audit (prod, high+), CodeQL; every Action pinned to a commit SHA (2026-11-27). Dependency review stays off until the repo's dependency graph is on. React Native a11y lint rules not added: eslint-plugin-react-native-a11y 3.5.1 peers ESLint 3-8, repo is on 9; the 48 pt, label and text-scale contract stays covered by tests and the Storybook a11y addon.
- BackButton, MenuLine and Field `underline` (CL-21..CL-23; `strongLine` dropped, the strong rule is the only one) moved over from Hearth with docs and stories (2026-11-27).
- `/app-kit`: format, ErrorBoundary, createNavContext (PR #3, merged).
- Sealed web session store (AES-256-GCM, non-extractable key, byte sealing) ported from Hearth @3f67242/e89a5a3; legacy names and database name are options (2026-11-27). Hearth's native delta since the seed needed nothing (already lint-clean here).
- Scaffold, studio sync, strict TypeScript and lint (2026-11-26).
- `/native` layer (CL-1..CL-20): pure tokens, ten themes, ThemeProvider and IconProvider, 13 components, stories (Light, Dark, EasyView), per-component docs, golden tokens.json and themes.css. qa-tdd green 3x; privacy-security PASS (P2 notes PS-R1..R4).
- Licence MIT (Chase, Nov 25); seeded files authored only by Chase and Claude on his behalf.

## In progress
- Nothing building; waiting for a base branch on GitHub.
- /platform (PL-1..PL-15, docs/product/SPEC-PLATFORM-LAYER.md): storage, secure session (AES-256-GCM), haptics, bytes, base64, random. qa-tdd found and the engineer fixed 2 P1 and 2 P2 defects; privacy-security PASS.

## Exact next step
Seed `main`, open the first PR, merge on green. Then: `/app-kit`, `/messenger` (registry plus fake transport), `create-app`, Hearth hand-over intake.

## Decisions to review
- STANDING RULE (Chase, Nov 28): Building Blocks is all MIT, and anything from Hearth (currently AGPL-3.0, his own code) can come into Building Blocks in full, relicensed MIT, whenever that is what the job needs. Never build a thinner rewrite, an interface-only version or a fake because of licensing. Licensing audit Nov 28 found two places this had happened: the messenger engine (intake #24; PR #21 is interface plus fake only) and the visibility core (intake #25, "stays separate" below is superseded). Hearth side: Hearth intake #233. Not licensing-driven but not yet queued, to check for the Hearth imports: upload queue, media cleaning pipeline (clean, cleanVideo, captureDate, pick), per-item media crypto, FakeBackend.
- Name and scope (Chase, Nov 26; issue 4): Building Blocks everywhere, never "component library"; Hearth is the source of truth; nothing generic stays in Hearth. Atlas-side updates (architect rule carve-out in studio-agents, migration plan rename, STUDIO-STATUS row) are done in their own PRs and files.
- Hand-over queue and gap list from the Hearth assessment: kit gaps PhotoTile, Chip, ListRow, SearchField, EmptyState, ErrorState, ScreenHeader, Badge, Row/Stack; add parseStored(schema), withTimeout; move FakeBackend out of src.
- One repo (`building-blocks`) with subpath layers, not several. Chase, Nov 28: Building Blocks is all MIT, including anything moved from Hearth, so the messenger engine moves into /messenger (name: not "chat", which reads as LLM). The visibility core stays its own package for now.
- Default font is the system font; a product passes its own. Default `os` follows `Platform.OS`.
- DECIDED (Chase, Nov 26): nothing generic stays in Hearth; the library is what other products and pipelines pull from. To move, with product words turned into options: BackButton, MenuLine, Field underline, photo look helpers, FaceTile/AddTile/PostcardStamp (as neutral components), mediaStore, saveToPhone, videoFiles, web uploadStore, the runtime and fake-runtime pattern, error messages, problem log and error report (injected reporter, version and scrubber).
- Done in hardening PR 2: stricter Screen, large-text and dark-mode pair tests (QA-R5..R7), SECURITY.md, dependabot.yml (secret scanning, audit and CodeQL already ran). Still open: device proof of 48 pt (needs a phone), PS-R4 rename or warn for the web twin, PS-R5 bytes doc note.

- Platform follow-ups (PS-R2 keychain option, PS-R3 lock and key-name escaping, web QA-R1..R3, save timer: done in the hardening PR 1; key names with `_` changed, accepted at 0.0.0), PS-R4 rename or warn for the web twin, PS-R5 bytes doc note. Commit 516dd7b is tagged `[qa:red BUG-41]` by mistake (it is only a run-log commit); history is not rewritten, ignore the tag.

- FINAL LICENSING SCAN (Chase, Nov 28; owner: thread 'Find pieces watered down for licensing'): when the other threads (handover and kit gaps, fake backend, messenger, Hearth imports, create-app, on-device Storybook, hardening) have finished, rescan building-blocks and Hearth for any fake, stub, interface-only or thinned-down copy made to avoid AGPL, and report. Every thread: if you are about to write something fresh because Hearth's code is AGPL, stop and move Hearth's code instead (standing rule above).

## Blockers
- None.
