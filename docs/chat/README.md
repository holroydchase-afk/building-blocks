# /chat

Import from `@holroyd/building-blocks/chat`. Three pieces a product needs around any encrypted messenger.

## The three pieces
- **Transport**: `ChatTransport { open(conversation), send(conversation, text) }`, with `ChatLine` and `ChatView`. This is all a chat screen talks to.
- **Registry**: `createChatRegistry({ kindOf, names })`. Register conversation kinds (`kind`, `people`, `title`). `resolve(conversation)` returns `{ kind, people, title }` or `null`, and never throws. A title that throws or is empty falls back to the other people's names joined with `andList`.
- **Fake transport**: `createFakeChatHub({ now, from })` is an in-memory chat for demos, web smoke tests and screen tests. `dump()` gives a JSON-safe copy; build a new hub from it to simulate an app kill. It is not encrypted: never for real messages.

## Usage with a real messenger
A messenger whose `open` and `send` have these shapes is a valid transport with no adapter.

```ts
import { createChatRegistry, createFakeChatHub, type ChatTransport } from '@holroyd/building-blocks/chat';

const registry = createChatRegistry({ kindOf: (id) => kinds[id], names });
registry.register({ kind: 'group', people: (id) => members(id), title: (id, viewer) => nameFor(id, viewer) });

const hub = createFakeChatHub({ now: () => new Date().toISOString() });
const transport: ChatTransport = useFake ? hub.transportFor(me) : realMessenger;
const view = await transport.open(conversationId);
await transport.send(conversationId, 'hello');
```

A person who is not in a conversation, a removed member and an unknown conversation all get `ChatNotFound` (`code: 'P0002'`). Empty text rejects with `ChatEmpty`, text over 4000 characters with `ChatTooLong`.

## Do and don't
- Do keep screens on the `ChatTransport` interface so the fake and the real thing swap freely.
- Do branch on `error.code`, not on HTTP status.
- Do use the fake only in demos and tests.
- Don't use the fake for real messages: it is never for real messages.
- Don't put keys, relays or visibility rules in this layer.
- Don't import a messenger package here.

## Why the cores stay separate
The messenger and visibility cores are their own packages. The messenger is AGPL-3.0-or-later; this library is MIT. This layer was written from the interface shape only, with no code copied or imported, so the licences stay apart. It also keeps scope small: no encryption, no relay, no visibility rules, no screens, no network here.
