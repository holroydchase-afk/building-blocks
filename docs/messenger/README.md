# /messenger

Import from `@holroyd/building-blocks/messenger`. The real end-to-end encrypted messenger engine (MLS, RFC 9420) plus three pieces a product needs around any messenger.

## The engine
`Messenger` (src/messenger/engine) is end-to-end encrypted group messaging on MLS ([RFC 9420](https://www.rfc-editor.org/rfc/rfc9420)). Messages are sealed on the device; the server only passes along bytes it can't open. A product plugs in three things:

| Interface | What it is |
|---|---|
| `Relay` | The server that stores and hands out opaque MLS bytes: device keys, key packages, key changes, welcomes and sealed messages |
| `Roster` | Who belongs in a conversation right now, with each person's device signing key |
| `Store` | This device's keys, group state and history. It holds private keys, so encrypt it at rest (for example with the secure session store from `/platform`) |

You also pass a secure random source (`random`). Never use `Math.random`; every key comes from it. `Messenger` satisfies `MessengerTransport`, so screens do not change when you swap it for the fake.

```ts
import { Messenger } from '@holroyd/building-blocks/messenger';

const chat = new Messenger({ relay, roster, store, me: userId, random: (n) => crypto.getRandomValues(new Uint8Array(n)) });
const view = await chat.open('crew-7');      // { status: 'ready' | 'waiting', lines }
await chat.send('crew-7', 'Shift starts at 7');
```

`open` does a full visit: it publishes this device's keys if needed, starts or joins the group, applies new key changes and messages in order, then adds or removes devices to match the roster. A new member is `waiting` until someone already in the group opens the conversation. When two devices change keys at once, one wins the epoch; the other catches up and retries, so the group never splits. Map the relay's "epoch taken" error to `EpochConflict` or pass `isEpochConflict` (`e.code === '23505'` on the Supabase template).

### Relay template
`src/messenger/relay/supabase.sql` is a ready-made relay for Supabase (Postgres plus PostgREST). It is SQL, not part of the JavaScript build or the jest run. Copy it into a migration, then write one function, your membership rule:

```sql
create or replace function private.messenger_people(p_conversation text)
returns table (user_id uuid, name text, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.display_name, m.joined_at
  from public.crew_members m join public.profiles p on p.id = m.user_id
  where m.crew_id::text = p_conversation
$$;
```

Map its RPCs to `Relay` and `Roster` one to one: `messenger_publish_device`, `messenger_key_package_count`, `messenger_start`, `messenger_claim`, `messenger_send`, `messenger_fetch` and `messenger_roster`. `src/messenger/relay/test.sql` checks the relay's rules with a toy membership rule (RELAY-1..9); run `psql "$DB_URL" -v ON_ERROR_STOP=1 -X -q -f src/messenger/relay/test.sql` on a scratch database. It runs in one transaction and rolls back.

### Crypto
The ciphersuite is `MLS_128_DHKEMX25519_CHACHA20POLY1305_SHA256_Ed25519` on [ts-mls](https://github.com/LukaJCB/ts-mls) 1.6.4 and the audited `@noble` libraries. HPKE (RFC 9180, base mode) is in `engine/crypto.ts` because Expo Go (Hermes) has no WebCrypto. Tests check interop with ts-mls's WebCrypto suite in both directions, the RFC 9180 known-answer vector, and a run with `crypto.subtle` removed.

**Warning: not externally audited.** `engine/crypto.ts` and the engine are our own code around audited libraries. They have not had an outside security review. Do not promise users more than that until one is done.

Known limits:
- There are no safety numbers yet. A compromised server could add a hidden device to a conversation.
- The server sees who talks in which conversation, when, and roughly how much.
- One device per person. A new device replaces the old one at the next key change, and history doesn't move with it.
- There is no push. The product decides when to call `open`.

## The three pieces around it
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
- Don't pass `Math.random` or any non-secure source as `random`.

## Scope
This layer holds the engine, relay template, registry, transport shapes and the fake. It holds no visibility rules (those live in `/visibility`, see `docs/visibility/README.md`), no screens and no network code of its own: the product supplies the `Relay`, `Roster` and `Store`.
