# /messenger

Import from `@holroyd/building-blocks/messenger`. Three pieces a product needs around any encrypted messenger.

## The three pieces
- **Transport**: `MessengerTransport { open(conversation), send(conversation, text) }`, with `MessengerLine` and `MessengerView`. This is all a messenger screen talks to.
- **Registry**: `createMessengerRegistry({ kindOf, names })`. Register conversation kinds (`kind`, `people`, `title`). `resolve(conversation)` returns `{ kind, people, title }` or `null`, and never throws. A title that throws or is empty falls back to the other people's names joined with `andList`.
- **Fake transport**: `createFakeMessengerHub({ now, from })` is an in-memory messenger for demos, web smoke tests and screen tests. `dump()` gives a JSON-safe copy; build a new hub from it to simulate an app kill. It is not encrypted: never for real messages.

## Usage with a real messenger
A messenger whose `open` and `send` have these shapes is a valid transport with no adapter.

```ts
import { createMessengerRegistry, createFakeMessengerHub, type MessengerTransport } from '@holroyd/building-blocks/messenger';

const registry = createMessengerRegistry({ kindOf: (id) => kinds[id], names });
registry.register({ kind: 'group', people: (id) => members(id), title: (id, viewer) => nameFor(id, viewer) });

const hub = createFakeMessengerHub({ now: () => new Date().toISOString() });
const transport: MessengerTransport = useFake ? hub.transportFor(me) : realMessenger;
const view = await transport.open(conversationId);
await transport.send(conversationId, 'hello');
```

A person who is not in a conversation, a removed member and an unknown conversation all get `MessengerNotFound` (`code: 'P0002'`). Empty text rejects with `MessengerEmpty`, text over 4000 characters with `MessengerTooLong`.

## Do and don't
- Do keep screens on the `MessengerTransport` interface so the fake and the real thing swap freely.
- Do branch on `error.code`, not on HTTP status.
- Do use the fake only in demos and tests.
- Don't use the fake for real messages: it is never for real messages.
- Don't put keys, relays or visibility rules in this layer.
- Don't import a messenger package here.

## Why the cores stay separate
The messenger and visibility cores are their own packages. The messenger is AGPL-3.0-or-later; this library is MIT. This layer was written from the interface shape only, with no code copied or imported, so the licences stay apart. It also keeps scope small: no encryption, no relay, no visibility rules, no screens, no network here.
