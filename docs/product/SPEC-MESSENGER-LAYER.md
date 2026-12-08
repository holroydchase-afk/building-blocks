# SPEC-MESSENGER-LAYER: the `/messenger` layer (task 4)

Source: Chase's Nov 28 brief. First cut was registry plus fake transport; the same day Chase ruled that Building Blocks is all MIT and anything from Hearth comes in full, so the real MLS engine (`Messenger`, ciphersuite, relay SQL template) now lives here too (intake #24). The seam is the shape of `Messenger.open` and `Messenger.send`, and `Messenger` satisfies `MessengerTransport`.

Job: the messenger pieces a product needs around any encrypted messenger, imported from `@holroyd/building-blocks/messenger`: a **transport** interface (what a messenger screen talks to), the **engine** (MLS, with Relay, Roster, Store, plus a Supabase relay SQL template),, a **registry** of conversation kinds (what makes a conversation, who is in it, what it is called to each viewer), and a **fake transport** (an in-memory messenger for demos, web smoke tests and screen tests).
Done when: every CH criterion has a passing test, suite green 3x, strict lint and typecheck clean, docs page written.
Stop rule: no visibility rules (they live in `/visibility`), no screens, no product words, no network code of our own (the product supplies Relay, Roster and Store).

## Shapes
- `MessengerLine { id, sender_id, name, text, at, mine }`, `MessengerView { status: 'ready' | 'waiting', lines }`, `MessengerTransport { open(conversation): Promise<MessengerView>; send(conversation, text): Promise<void> }`. These are structurally the same as the messenger's, so a `Messenger` instance is a valid `MessengerTransport` with no adapter (`send` returns the sent `MessengerLine`, which the transport type allows).
- `ConversationKind { kind, people(conversation), title(conversation, viewer) }` and `createMessengerRegistry()` with `register`, `get`, `kinds`, `resolve(conversation)` (a conversation id maps to its kind through a product-supplied `kindOf`).
- `createFakeMessengerHub({ now, kindOf? })` with `.transportFor(userId)`, `.addMember`, `.removeMember`, `.dump()`.

## Acceptance criteria
- MG-1 `package.json` `exports` has `./messenger`; one entry `src/messenger/index.ts`; every source file has the MIT SPDX header and copyright.
- MG-2 Registry: `register` adds a kind; registering the same name twice throws; `get` of an unknown kind returns undefined; `kinds()` lists names in registration order.
- MG-3 `resolve(conversation)` returns `{ kind, people, title }` for a registered conversation and `null` for an unknown conversation or an unregistered kind. It never throws for unknown input.
- MG-4 `title(conversation, viewer)` can differ by viewer (the registry passes the viewer through untouched), and a title function that throws or returns an empty string falls back to a joined list of the other people's names (`andList` words from `/app-kit`).
- MG-5 Fake transport: two users in one conversation exchange messages; each reads them oldest first, with `mine` true only on the reader's own lines, the sender's name, a numeric increasing `id` and an ISO `at` from the injected clock.
- MG-6 A person who is not in the conversation gets a refusal that behaves as "not found" (`MessengerNotFound`, `code: 'P0002'`) on `open` and `send`, and nothing is stored. An unknown conversation behaves the same.
- MG-7 A member added later reads only messages sent after they joined; before the first `open` after joining a new member is `waiting` once and `ready` after, so screens can show both states.
- MG-8 A removed member is refused at once (MG-6 behaviour), and the others' history stays.
- MG-9 `send` trims text; empty or whitespace-only text rejects with `MessengerEmpty` and stores nothing; text over 4000 characters rejects with `MessengerTooLong`.
- MG-10 Messages sent at the same clock time keep their send order (ids, not times, decide).
- MG-11 `dump()` returns a plain JSON-safe copy of every conversation, and a fake hub built from a `dump()` carries on with the same ids (for tests that simulate an app kill).
- MG-12 The fake is clearly not secure: the docs page and the class doc say "never for real messages", and it makes no network call and uses no randomness.
- MG-13 No product words (same grep as CL-10) in `src/messenger`, its tests and docs.
- MG-14 Docs page `docs/messenger/README.md`: the engine, relay template and the not-externally-audited warning, the registry and fake, a usage example, do and don't, and scope.

## API fixed by the tests (QA-R1)
Conversation ids are strings. `createMessengerRegistry({ kindOf, names })` (`names` maps a person id to a name for the title fallback). `createFakeMessengerHub({ now, from })` (`from` is a `dump()`), with `hub.addMember(conversation, userId, name)` and `hub.removeMember(conversation, userId)`. `resolve(c).title(c, viewer)` is callable.

## Engine (moved from Hearth, intake #24)
- PKG-1..7 (engine tests, `src/messenger/engine/__tests__/engine.test.ts`): engine against in-memory fakes of Relay, Roster and Store; PKG-7 checks `Messenger` is a `MessengerTransport`.
- MSG-4 and T8 (`mlsCrypto.test.ts`): no WebCrypto needed, interop with ts-mls both ways, RFC 9180 A.2.1 vector, tampering refused.
- RELAY-1..9: `src/messenger/relay/test.sql`, run by hand with psql; kept out of jest.
- Random-source rule: every key comes from the `random` option (secure source only, never `Math.random`).
- Deps (exact): `@noble/curves` 2.0.1, `@noble/hashes` 2.0.1, `ts-mls` 1.6.4; dev: `@hpke/core` 1.9.0, `@hpke/chacha20poly1305` 1.8.0 (interop test only).
