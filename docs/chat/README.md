# /chat: a chat screen for talking to an assistant

Import from `@holroyd/building-blocks/chat`. A pure controller, a port to your model, a registry of components the assistant may show, and accessible React pieces. Built on `/native` (tokens, theme, kit). Spec: `docs/product/SPEC-CHAT-LAYER.md`.

This is for a person talking to an assistant. `/messenger` is a different layer: encrypted person-to-person chat.

## Quick start

```tsx
import { ChatScreen, createChat } from '@holroyd/building-blocks/chat';

const chat = createChat({ adapter: myAdapter, now: () => Date.now(), newId: () => randomId() });

export const Help = () => <ChatScreen chat={chat} />;
```

`now` and `newId` are required: the controller never reads the clock or makes ids itself, so tests can pin both.

## The ChatAdapter port

```ts
interface ChatAdapter { stream(input: { messages: ChatMessage[]; signal: AbortSignal }): AsyncIterable<ChatEvent> }
type ChatEvent =
  | { type: 'text-delta'; text: string }
  | { type: 'component'; kind: string; payload: unknown; id?: string }
  | { type: 'component-update'; id: string; kind: string; payload: unknown } // replaces the card with that id in place; an unknown id appends
  | { type: 'done' }
  | { type: 'error'; message: string };
```

The block has no key, URL, model name or network call. You write the adapter against your own server.

**Warning: the API key stays behind your own proxy.** Never put a model key in the app, in `app.json`, in an env var that is bundled, or in this adapter. The app calls your server; your server holds the key, checks who is asking, rate limits, and calls the model.

The server must treat everything from the app as untrusted: re-validate the messages, cap their number and size, rate limit, and never trust the roles or parts the app sends (rebuild the conversation yourself and accept only user text). Also note that an error `message` you stream back is shown to the person verbatim (up to 200 characters), so never put internals in it: no stack traces, hosts, ids or provider names.

Worked example of the adapter shape, with a made-up proxy that streams one JSON event per line (swap in your own transport; the app code, not this block, owns the network call):

```ts
const adapter: ChatAdapter = {
  async *stream({ messages, signal }) {
    const lines: AsyncIterable<string> = yourProxyLines('/your/proxy', { messages, signal }); // your code
    for await (const line of lines) {
      const ev = JSON.parse(line) as ChatEvent;
      yield ev;
      if (ev.type === 'done' || ev.type === 'error') return;
    }
    yield { type: 'done' };
  },
};
```

Honour `signal`: stop reading when it aborts. The controller also ignores anything a stream yields after Stop or New chat, so a slow adapter cannot change the screen.

### Example: a Vercel AI SDK adapter

Untested, and not verified against current SDK docs. Treat it as a sketch of the shape only and check the SDK's own docs first.

The SDK call belongs in **your server route**, where the model and key live. The app's adapter only reads the stream your route sends back. Server side (sketch):

```ts
import { streamText } from 'ai'; // untested: names and options may have changed

// inside your route, after you have validated and rebuilt `messages`
const result = streamText({
  model: yourModel, // configured on the server
  messages,
  onError: () => { /* tell your route to send { type: 'error', message: 'The assistant is not available right now.' } */ },
});
// stream result.textStream to the app as { type: 'text-delta' } lines, then { type: 'done' }
```

App side: read the lines and yield them. A stream that fails must yield `error`, not `done`:

```ts
const adapter: ChatAdapter = {
  async *stream({ messages, signal }) {
    try {
      for await (const line of yourProxyLines('/your/route', { messages, signal })) {
        const ev = JSON.parse(line) as ChatEvent;
        yield ev;
        if (ev.type === 'done' || ev.type === 'error') return;
      }
      yield { type: 'error', message: 'The reply stopped early.' }; // ended without done
    } catch {
      if (!signal.aborted) yield { type: 'error', message: 'The assistant is not available right now.' };
    }
  },
};
```

## The controller

`createChat({ adapter, registry?, store?, now, newId, maxTextLength?, maxParts? })` returns `{ getState, subscribe, send, stop, retry, reset }`.

- `state` is `{ status: 'idle' | 'sending' | 'streaming' | 'error', messages, error? }`. State objects are never changed in place.
- `send(text)` trims, then rejects with `ChatEmpty`, `ChatTooLong` (default 4000 characters) or `ChatBusy`. It resolves when the reply ends and never rejects because of the adapter: failures become `status: 'error'` with a short plain `state.error`.
- `stop()` aborts, keeps the text so far and marks the message `stopped`. `reset()` aborts and clears. `retry()` after an error re-sends the last user message and replaces the failed reply.
- Caps: 4000 characters of text and 20 parts per reply (both options). Extra parts are dropped and the reply ends with "(more not shown)"; an empty reply says "(no reply)".
- The adapter gets a copy of the messages. The controller never logs.
- `store` is optional (`load`, `save`, and an optional `clear`). `save` runs once per finished reply. `reset()` also clears the store: it calls `clear()` when present, otherwise `save([])`, so a cleared chat does not come back. Without a store nothing leaves memory.
- Components: a `component` event whose payload is over 8 KB serialised, or whose kind is longer than 64 characters, is never stored or saved; a short plain note takes its place.

React: `useChat(chat)` gives the state plus the actions through `useSyncExternalStore`. Unmounting only unsubscribes; it never stops a reply.

## Component registry

The assistant can ask for a component by name. Every payload is checked by the kind's own validator, and anything wrong, over 8 KB when serialised, or throwing is shown as plain text instead. Nothing from the assistant is treated as markup or code.

```tsx
const registry = createComponentRegistry();
registerBuiltIns(registry);
registry.register<{ city: string }>({
  kind: 'WeatherCard',
  validate: (p) => (typeof (p as { city?: unknown })?.city === 'string' ? { ok: true, value: { city: (p as { city: string }).city } } : { ok: false, error: 'needs a city' }),
  render: (value) => <Txt>{value.city}</Txt>,
  fallbackText: () => 'Weather',
});
<ChatScreen chat={chat} registry={registry} />
```

`register` throws on a duplicate kind. `resolve(part, ctx?)` returns an element or a string and never throws. `ctx` is `{ send(text), readOnly? }`.

### Built-ins (`registerBuiltIns`)

| Kind | Payload | Behaviour |
|---|---|---|
| `ChoiceButtons` | `{ prompt, choices: [{ id, label, variant?, primary? }] }`, 1 to 6 choices, label 1 to 40 characters; `variant: 'quiet'` draws a button with no fill (for Skip); `primary: true` fills the first such choice with the accent (primary beats quiet; other values ignored) | Tapping a choice sends its label once, then the buttons are disabled. |
| `InfoCard` | `{ title, body, tone?, label? }`, title up to 80, body up to 600, `label` up to 40 characters replaces the tone word (an empty string hides it), tone `info`, `warning` or `success` | An unknown tone becomes `info`. A leading word (Note, Warning, Done) carries the tone, and a warning is dashed ink, never red alone. Info cards have a 1 pt `line` hairline edge, success keeps its `safe` edge, warning its 2 pt dashed ink edge. |
| `SimpleForm` | `{ title, fields: [{ id, label, type: 'text' \| 'choice', options?, defaultValue?, required? }], submitLabel }`, 1 to 6 fields | `defaultValue` (1 to 200 characters, and one of the options on a choice field, else the payload is refused) prefills a field. A field is Required unless `required: false`; only required fields say Required and block submit when empty. An empty optional field sends its default, or an empty answer. Sends one message of `label: value` lines. Shows the fixed line "Your answers are sent to the assistant" (the answers go to your model, so the person is told). Read only afterwards, and the button says Sent. |
| `StepList` | `{ title, steps: [{ id, label, status: waiting \| working \| done \| stopped \| unreadable, note? }], footer?, tone? }`, 1 to 12 steps | A card of rows, each with a mark and the status word as text. Working shows the platform spinner, or a static ring when Reduce Motion is on. Replaceable in place by id with a `component-update`. |

Validators reject payloads with `render`, `html`, `onPress` or `__proto__` keys (and a few more such keys). Components in older messages, or while the chat is busy, are look-only.

## The pieces

- `ChatScreen { chat, registry?, title? }`: list, composer, Retry, New chat (asks "Clear this chat?" with Clear and Keep first, and is off while a reply is on its way), announcements. Uses the built-ins if you pass no registry. `title` draws a large header with New chat (or its Clear and Keep question) on the same row; leave it out when your navigation already shows one, and New chat then sits on its own right-aligned line. A card appended to an open reply is scrolled into view with a `SPACE.md` margin above it. The screen's footer draws the one divider above the composer; `Composer` and `MessageList` draw no side gutter of their own, so the host screen's `SPACE.lg` padding is the one left gutter for title, cards and composer.
- `MessageList { messages, registry?, send?, interactive? }`: bubbles, newest in view unless the reader scrolled up (a newest message taller than the screen is scrolled to its start, never its tail; a card appended to the open reply is scrolled into view by its own top, and an in-place update never scrolls), and an empty state. `ChatScreen` forwards `emptyTitle` and `emptyLine` to it.
- `Composer { status, onSend, onStop, maxLength? }`: Send is disabled, never hidden, when empty; it becomes Stop while a reply is on its way. The box has a 1 pt edge (2 pt accent when focused), grows to 6 lines, and shows "4,000 character limit" near the end.

## The fake adapter: never for real use

`createFakeChatAdapter({ script, delayMs?, clock? })` replays a script, one step per `send`, wrapping to the first. Steps: `{ text }` (sent as deltas of at most 12 characters), `{ component: { kind, payload } }`, `{ error }`, `{ hang: true }` (waits for abort). No randomness, no network, and no timer unless `delayMs` is set. It is exported from the main entry for tests and stories. **Never for real use**: it does not talk to any model.

## Privacy

Nothing is stored except through the optional `ChatStore` you pass. The block never logs message text, makes no network calls and has no analytics. Loaded messages are shape-checked and capped (text length, parts, fallback text, unique ids, no components on user messages) before use.

## Accessibility

- Every control (Send, Stop, Retry, New chat, each choice, form submit) has a label, a visible word and a 48 pt target. Text scales with the phone's text size and uses the theme's type scale, so Easy view keeps everything at 17 or more.
- Ink on bubbles is 7:1 in every theme, mode and high-contrast set; the assistant's bubble uses the page colour with no edge. Yours keeps the page colour (a darker fill would drop pomegranate light below 7:1) and has a 1 pt `line` edge, never the accent; a reply with a component is full width. A reply that is only a component carries a screen-reader-only "Assistant" label.
- One polite live region says "Assistant is replying" once when a reply starts, never the words as they stream, and holds the whole reply once when it ends. On iPhone the same text is announced. The waiting line ("Waiting for a reply") is polite too. An error is announced once, assertively; the default error reads "Something went wrong. Tap Retry to send it again."

## Do and don't

- Do put the model key and the call behind your own server.
- Do keep the number of registry kinds small and every payload small.
- Don't render assistant text as markup or HTML, or add a kind that does.
- Don't use the fake adapter in a real build.
- Don't expect persistence, attachments, voice, markdown or tool loops: out of scope.

## Scope

One conversation. No real model adapter, no tool-use loop, no markdown, no attachments, no conversation list.


### ChatScreen extras

- `composerDisabled` (only boolean `true`) makes the input read-only and disables Send; `composerDisabledText` is then the placeholder, a visible hint line and the input's accessibility hint. Stop still works while a reply is in flight.
- `headerSlot` takes New chat's place on the title row (or the standalone line with no title); `hideNewChat` (boolean `true`) hides New chat.
