# SPEC-MESSENGER-LAYER: the `/messenger` layer (task 4)

Source: Chase's Nov 28 brief ("/messenger: registry plus fake transport; the messenger and visibility cores stay separate packages"). The seam mirrors the shape of `@holroyd/messenger` (`Messenger.open`, `Messenger.send`, `Line`, `View`), written again here from the interface only. No code is copied or imported, because that package is AGPL and this library is MIT.

Job: the messenger pieces a product needs around any encrypted messenger, imported from `@holroyd/building-blocks/messenger`: a **transport** interface (what a messenger screen talks to), a **registry** of conversation kinds (what makes a conversation, who is in it, what it is called to each viewer), and a **fake transport** (an in-memory messenger for demos, web smoke tests and screen tests).
Done when: every CH criterion has a passing test, suite green 3x, strict lint and typecheck clean, docs page written.
Stop rule: no encryption, no relay, no MLS, no visibility rules (those stay in their own packages), no screens, no product words, no network.

## Shapes
- `MessengerLine { id, sender_id, name, text, at, mine }`, `MessengerView { status: 'ready' | 'waiting', lines }`, `MessengerTransport { open(conversation): Promise<MessengerView>; send(conversation, text): Promise<void> }`. These are structurally the same as the messenger's, so a `Messenger` instance is a valid `MessengerTransport` with no adapter.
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
- MG-14 Docs page `docs/messenger/README.md`: the three pieces, a usage example with a real messenger plugged in through the same interface, do and don't, and why the cores stay separate (licence and scope).

## API fixed by the tests (QA-R1)
Conversation ids are strings. `createMessengerRegistry({ kindOf, names })` (`names` maps a person id to a name for the title fallback). `createFakeMessengerHub({ now, from })` (`from` is a `dump()`), with `hub.addMember(conversation, userId, name)` and `hub.removeMember(conversation, userId)`. `resolve(c).title(c, viewer)` is callable.
