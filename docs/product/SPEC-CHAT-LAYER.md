# SPEC-CHAT-LAYER: the `/chat` layer (CH-1..CH-27)

Source: intake issue #42 (Chase, Nov 25), claimed by Lane A in HANDOFF ("agent chat: message list, composer, streaming, a registry of components the agent may render with validated payloads, a fake transport"). Pattern copied from SPEC-MESSENGER-LAYER (one entry, port plus fake, registry) and SPEC-FAKE-RUNNER (injected clock, no timers when unset). `CH-` had no clash in `docs/` or `src/`.

Goal fit: serves the Building Blocks bet that any product gets a tested, accessible base instead of rewriting it, and the accessibility contract in CLAUDE.md. Call: **build** (nothing in `/native`, `/app-kit` or `/messenger` does AI chat; `/messenger` is person-to-person and stays untouched).

Job: the pieces a product needs for a person talking to Claude, imported from `@holroyd/building-blocks/chat`: a pure **controller** (`createChat`), a **ChatAdapter** port, a **component registry** for what the model may show, three built-in components, React bits (`useChat`, `MessageList`, `Composer`, `ChatScreen`) and a **fake adapter**.
Done when: every CH criterion has a passing test, suite green 3x, strict lint and typecheck clean, Storybook builds, docs page written.
Stop rule: no network, `fetch`, API key, model name or SDK in the block (the key lives behind the product's own proxy). No gluestack or other UI library import. No new runtime dependency. No product words (same grep as CL-10). No tool-use loop, no markdown or HTML rendering, no attachments, no voice, no persistence beyond the optional port.

## Shapes
- `ChatPart = { type: 'text'; text } | { type: 'component'; kind; payload; fallbackText }`; `ChatMessage { id, role: 'user' | 'assistant', parts, status: 'streaming' | 'done' | 'error' | 'stopped', at }`.
- `ChatStatus = 'idle' | 'sending' | 'streaming' | 'error'`; `ChatState { status, messages, error? }`.
- `ChatEvent = { type: 'text-delta'; text } | { type: 'component'; kind; payload } | { type: 'done' } | { type: 'error'; message }`.
- `ChatAdapter { stream(input: { messages: ChatMessage[]; signal: AbortSignal }): AsyncIterable<ChatEvent> }`. No key, no URL, no fetch here.
- `createChat({ adapter, registry?, store?, now, newId, maxTextLength?, maxParts? })` returns `{ getState, subscribe, send, stop, retry, reset }`. Defaults: 4000 characters per message, 20 parts per message.
- `createComponentRegistry()` with `register({ kind, validate(payload) -> { ok: true; value } | { ok: false; error }, render(value, ctx), fallbackText(payload) })`, `get`, `kinds`, `resolve(part)`.
- `ChatStore { load(): Promise<ChatMessage[]>; save(messages): Promise<void> }`; the default is in memory.
- `createFakeChatAdapter({ script, delayMs?, clock? })`; a script step is a text reply (split into deltas), a component, an error, or `hang` (waits for abort).

## Acceptance criteria
Package and scope
- CH-1 `package.json` `exports` has `./chat` (one entry `src/chat/index.ts`) and no `./chat/testing`; every source file has the MIT SPDX header and copyright; the fake adapter is exported from the main entry.
- CH-2 No product words in `src/chat`, its tests, stories and docs; no import of gluestack, no `fetch`, `XMLHttpRequest`, `WebSocket` or `process.env` (a grep test over `src/chat`); `package.json` dependencies unchanged.

Controller (pure, no React)
- CH-3 `send('hi')` with a one-reply adapter -> state goes idle, sending, streaming, idle; messages are user then assistant, ids from `newId`, `at` from `now`; the assistant text equals the joined deltas; subscribers are called once per change and `unsubscribe` stops calls.
- CH-4 `send` trims text; `''` or `'   '` is refused with `ChatEmpty` and nothing is stored or sent to the adapter; text over `maxTextLength` (4001 with the default) rejects with `ChatTooLong`; exactly 4000 is accepted.
- CH-5 `send` while status is `sending` or `streaming` rejects with `ChatBusy` and the first reply is not disturbed (the same action twice).
- CH-6 `stop()` while streaming aborts the signal the adapter got, keeps the text so far, sets that message `stopped`, status idle; `stop()` while idle does nothing and does not throw.
- CH-7 Stale stream: after `stop()` or `reset()`, deltas an adapter still yields never change state (assert with an adapter that ignores abort and yields 3 more deltas).
- CH-8 Adapter emits `{ type: 'error' }`, or its iterator throws, -> status `error`, `state.error` is a short plain message (the adapter's `message`, or "Something went wrong" for a thrown value), the partial message is `error`, and the controller never throws out of `send`.
- CH-9 `retry()` after an error re-sends the last user message: the failed assistant message is replaced, the user message is not duplicated; `retry()` with no error does nothing.
- CH-10 `reset()` aborts any stream, clears messages and error, status idle; the adapter receives a fresh message list on the next `send`.
- CH-11 Caps: more than `maxParts` parts in one assistant message (21 with the default) drops the extras and keeps the message `done` with a final plain-text part "(more not shown)"; a total message text over the cap is cut at the cap, never thrown. A `done` with no parts at all yields one text part "(no reply)".
- CH-12 The adapter receives a copy: mutating `messages` inside `stream` changes nothing in `getState()`; state objects are never mutated in place (`getState()` before and after a delta are different objects).
- CH-13 The controller never logs and never calls `console` (spy test with message text `'secret-text'`); with the default store nothing leaves memory, and with a `ChatStore` `save` gets the finished list once per completed reply (not per delta) and `load` failure starts empty.

Component registry
- CH-14 `register` adds a kind; the same kind twice throws; `kinds()` lists names in registration order; `get` of unknown returns undefined.
- CH-15 `resolve` returns the rendered element for a valid payload; for an unknown kind, an invalid payload, a payload over 8 KB when serialised, a `render` that throws, or a `validate` that throws, it returns the plain `fallbackText` (or the part's `fallbackText` when the kind is unknown) and never throws.
- CH-16 Nothing from the model is treated as markup: a text part or payload string like `<script>x</script>` or `javascript:alert(1)` shows as literal text; a payload carrying a `render`, `html`, `onPress` or `__proto__` key is rejected by the built-in validators (JSON-parsed `__proto__` input stays an own property and `Object.prototype` is unchanged).
- CH-17 Built-in `ChoiceButtons` (`{ prompt, choices: [{ id, label }] }`, 1 to 6 choices, label 1 to 40 characters; a lone choice such as "Start over" is a valid button, 0 or 7 and more fall back to text; tests CB-1..CB-8): invalid shapes fall back; tapping a choice calls `send(label)` once, then the buttons are disabled so a second tap sends nothing.
- CH-18 Built-in `InfoCard` (`{ title, body, tone? }`, title up to 80 and body up to 600 characters, `tone` one of `info`, `warning`, `success`): renders title and body with `Txt`/`Card` from `/native`; an unknown tone falls back to `info`.
- CH-19 Built-in `SimpleForm` (`{ title, fields: [{ id, label, type: 'text' | 'choice', options? }], submitLabel }`, 1 to 6 fields): submit with `{ name: 'Sam', size: 'Large' }` sends one user message of lines `label: value`; an empty required text field blocks submit with a visible message; after submit the form is read only.

React bits and accessibility
- CH-20 `useChat(chat)` uses `useSyncExternalStore`; a component that unmounts mid-stream unsubscribes and does not call `stop()` unless asked, and a second mount sees the same state.
- CH-21 Every tappable control (send, stop, retry, new chat, each choice, form submit) has an accessibility label, a visible word and a 48 pt minimum target (`MIN_TARGET` from `/native`); the composer's Send is disabled, not hidden, when empty.
- CH-22 Text uses `Txt` styles that scale with the phone's text size (no `allowFontScaling={false}` anywhere in `src/chat`); with Easy view on, every chat style resolves to 17 or more; ink on bubble contrast is at least 7:1 and accent text 4.5:1 in every theme, mode and high-contrast set (computed with `contrast` from `/native`).
- CH-23 Streaming announce: one polite live region holds the latest assistant text, updated when a reply finishes or at most once every 2 seconds (fake clock) while streaming, never once per delta (50 deltas in 1 second -> at most 1 update); an error is announced once, assertively.
- CH-24 `MessageList` renders 500 messages without error, keeps the newest in view after a send, and shows an empty state with a visible prompt when there are none; `ChatScreen` shows the failure with a Retry button and the partial text when status is `error`.

Fake adapter and docs
- CH-25 `createFakeChatAdapter({ script, delayMs, clock })`: steps replay in order, one per `send`, and wrap to the first after the last; text arrives as deltas of at most 12 characters; with `delayMs: 40` on a fake clock the first delta lands at 40 ms and not at 39; with `delayMs` unset no timer is used; `hang` ends only on abort and then the stream stops cleanly; no randomness, no network; class doc and docs page say "never for real use".
- CH-26 Docs page `docs/chat/README.md` and a Storybook story: the adapter port with a worked proxy example (the key stays behind the product's own server; no key, URL or fetch in the block), the controller and `useChat`, the registry with a custom component example, the three built-ins, the fake, privacy (nothing stored except the optional `ChatStore`; no logging of message text), the accessibility contract, do and don't, scope. `docs/chat/` is linked from `docs/GETTING-STARTED.md`, and `HANDOFF.md` and the README layer list stop calling `/chat` deferred.

## API fixed by the tests (QA-R1)
`createChat` options and `ChatEmpty`, `ChatTooLong`, `ChatBusy` error classes as above; `send` resolves when the reply ends (so tests can `await` it); `stop` and `reset` are synchronous; `register` throws on a duplicate; `resolve(part)` returns a React element or a string, never throws. Time and ids come only from `now` and `newId`; tests pin both (never today's date).

## Update a card in place (CR-1..CR-14, added by qa-tdd from the front-door thread; not built yet)
Why: a card the model showed (an order status, a checklist) goes stale; today the controller only appends, so the reader gets a second card and two screen-reader readings.
- Shapes: `ChatPart` component parts and the `component` event may carry an optional `id` (string, never drawn or spoken). New `ChatEvent` `{ type: 'component-update'; id; kind; payload }`.
- A `component-update` replaces the most recent component part with that `id`, in any assistant message, at the same position: kind, payload and `fallbackText` change, order, part count and message count do not (CR-2, CR-3). State objects stay immutable and the payload is copied (CR-5).
- Unknown `id`: the update **appends** a component part carrying that `id` (decision, CR-4), so a first update after a restart still shows something; a later update then replaces it. At the part cap an append is dropped like any other part; a replace never counts against the cap (CR-6). A missing, empty or non-string `id` ignores the event (CR-7).
- The 8 KB payload cap applies; an oversize replacement leaves the existing card untouched and adds nothing (CR-6).
- A reply made only of updates creates no assistant bubble and no "(no reply)" (CR-8). Stale events after `stop()` or `reset()` change nothing (CR-9). The adapter, the store and `retry()` see the replaced payload (CR-10).
- `MessageList` draws the replacement in place, keeps order, and keeps older messages look-only (CR-11, CR-12, CR-14).
- Screen readers: the polite region changes only when what is heard changes. A real change to a card announces "Card updated: <fallbackText>" once; a same-text update, or 50 updates in a second, announces at most once (CR-13).
- Open for Chase: should `component` with an already used `id` also replace? Tests are silent; the engineer should keep it appending until decided.

## Scroll on append (CS-1..CS-9, added by qa-tdd from the front-door thread; not built yet)
Why: when a stream appends cards to an existing assistant bubble (timeline + result + choices = 630 px, measured in headless chromium at 360x640), scroll-to-start does not hold and the bubble top lands 140 px above the header. Today only a whole new message is scrolled to; the bubble's last-known layout is also stale after an append.
- Each component part's wrapper reports `onLayout`; a card's top is its bubble's y plus its own y.
- On the content-size change after an APPEND of a component part to the existing last assistant message (same id, more parts, new last part is a component) while the reader is at the end: one `scrollTo({ y })`, never `scrollToEnd`. A card shorter than the viewport keeps its top in view (cardBottom - viewport <= y <= cardTop); a taller card aligns its top (y = cardTop) (CS-1, CS-2).
- Never scroll on an in-place `component-update` (same part count) or a same-length re-render, even when the content height changes (CS-3, CS-4).
- Unchanged: streamed text follows the end (CS-5), a new message keeps today's scroll-to-start or pin-to-bottom rule (CS-6), a reader who scrolled away is never moved (CS-7), an appended text part follows the end (CS-8). CS-9 proves the whole path through `ChatScreen` and the controller.
- Not covered (needs a device): real clamping of `scrollTo` at the end of the content, animated vs reduce-motion timing, RTL.

## Stay following (CS-10..CS-15, Dec 4, from the front door's real-browser repro at 360x640)
Why: the newest card sat below the fold after a tap even after scroll-on-append. Causes found in a real export: (1) after the list scrolls itself the content keeps growing, so the measured gap to the end passes 80 and the list decided the reader had scrolled away; (2) its own animated scroll sends throttled mid-way scroll events; (3) on send, the browser clamps `scrollTop` while the content briefly shrinks and fires a scroll event that reads as "away".
- The list remembers where it placed the reader. A scroll event at or below that position less 80 still counts as following; scrolling up past it means the reader moved (CS-10, CS-11).
- Events between the offset it scrolled from and its target, while its own animated scroll glides (at most 1 s), are not the reader (CS-13).
- A new user message re-pins the list for 1.5 s, so a clamp event after a send does not stop it following (CS-14); a reader who scrolled away and no send happened stays away (CS-12, CS-15).
- If the newest bubble has not reported its layout when the size changes, the bubble's first layout finishes the alignment (no extra scroll when layout arrives first).
- Proof: front door export at 360x640, tap an example: newest card top 456 px below the list top before, 0 after; 1280x800 unchanged and visible.

## Chat polish (CP-1..CP-14, added by qa-tdd from the front-door UX review, 5/10 at 360x640; not built yet)
Why: the front-door product's reviewer asked for four kit-level fixes in `src/chat`. Tests: `src/chat/__tests__/polish.test.tsx`. Jest cannot measure pixels, so layout is proved through styles (a thing's left edge = the horizontal padding and margin of its host ancestors).
1. **Card edges (CP-1..CP-4).** An InfoCard with tone `info` (or no tone) has a 1 pt border in the theme `line` colour, in light and dark. The 2 pt edge is kept for the `warning` tone (dashed ink, never red, with its word) and for `success` (`safe` colour, unchanged). Accent is never an info edge. Scope note: the kit has no tappable bordered card today (ChoiceButtons and SimpleForm draw buttons and fields, no card edge), so "accent only for tappable cards" is a rule for future kinds, not a change now.
2. **Scroll margin (CP-5, CP-6).** The one `scrollTo` after an appended card goes to `bubble y + card y - SPACE.md`, clamped at 0. Still never on an in-place update, a same-length re-render, or when the reader scrolled away (CS-3, CS-4, CS-7). This changes CS-2 and CS-9 (they pinned the exact card top; now top minus `SPACE.md`).
3. **New chat on the title row (CP-7, CP-8).** With a `title`, the title and New chat are one row, New chat trailing; "Clear this chat? Clear Keep" replaces it on that same row. About 120 px saved at 360x640. Without a `title` the host app owns its header and ChatScreen cannot share a row with it, so the control stays on its own right-aligned line (app code, skipped; no test).
4. **Composer (CP-9..CP-14).** Exactly one divider above the composer, in the `line` colour: the Screen footer's. `Composer` alone draws none (host owns it; CP-10), so the two no longer stack. Send is the accent fill with text and the muted fill when empty (CP-11, already true: guard) with AA label contrast in both themes. The composer row aligns to the start so Send sits on the first text line, and Send and the box keep the 44 pt minimum (CP-12). Title, cards and composer share one left gutter that is a single `SPACE` token (CP-13, CP-14); today the composer is 8 pt further in than the title and the cards 12.
- Existing tests that pin the old look: `scroll-append.test.tsx` CS-2 and CS-9 (updated here for the margin). `review1.test.tsx` UX-R5 (warning edge 2 pt, not danger) and UX-R4 (input edge) still hold. No existing test pins the info card's 2 pt accent edge, the composer's own divider, or the standalone New chat band.
- Not covered (needs a device): real pixel gutters and the 120 px saving, Send alignment against a wrapped multi-line box, RTL, large text.

## StepList card (SL-1..SL-11, added by qa-tdd from the front-door thread; not built yet)
Why: the front-door product shows a checklist of steps (reading documents, one row per step) that changes as work finishes. A fourth built-in kind, next to InfoCard. Tests: `src/chat/__tests__/steplist.test.tsx`.
- Kind `StepList`, added by `registerBuiltIns` after `SimpleForm` (SL-1). Payload `{ title; steps: { id; label; status; note? }[]; footer?; tone? }`, `status` one of `waiting | working | done | stopped | unreadable`, `tone` one of `info | success | warning` (unknown tone = info, like InfoCard).
- Limits (validator, SL-9, SL-10): title 1 to 80 non-blank; 1 to 12 steps; step id 1 to 64 and unique in the card; label 1 to 80 non-blank; note up to 120; footer up to 200; whole payload up to 8 KB; the shared forbidden keys reject the card. Anything else falls back to text: the title when there is one, else `(steps not shown)`. Only known fields are copied; the payload is never mutated. Note and footer caps are decisions by qa-tdd (the request gave none); the engineer may change them with the tests.
- Row (SL-2..SL-5): mark, label, status word (Waiting, Working, Done, Stopped, Unreadable) as drawn text, label first; a note under the label. The row is one accessible element (`testID steplist-row-<id>`) reading `<label>, <status word>[, <note>]`, not a button; the mark (`steplist-mark-<id>`, hiding from screen readers) holds a shape (`steplist-shape-<status>`): dot, spinner, check, stop-sign, question mark. Working is the platform spinner, a static ring when the phone's Reduce Motion is on (`theme.reduceMotion`). At 360 wide a row stays one line: the label is one line, tail ellipsis, may shrink; the status word never shrinks or clips. Font scaling is never turned off.
- Chrome (SL-6): as InfoCard (info 1 pt `line`; warning 2 pt dashed ink, never red; success 2 pt `safe`). Title is a header. Contrast: words 4.5:1, marks 3:1 on the card colour, light and dark (SL-7).
- Update (SL-8): a `component-update` by `id` replaces the card in place through the generic mechanism; an invalid replacement draws as text in the same place. The step id and the part id are never drawn or spoken (SL-11).
- Not covered (needs a device): real one-line fit at 360 wide with large text, the spinner animation, a screen reader's actual reading, RTL.
- Existing tests pinning the three-kind list: none found (registry tests check only custom kinds).
## Primary choice, disabled composer, header slot (CX-1..CX-29, added by qa-tdd from the front-door thread; built)
Tests: `src/chat/__tests__/choiceprops.test.tsx`. Three small, additive props; defaults keep today's look.
1. **ChoiceButtons `primary` (CX-1..CX-10).** A choice may carry `primary?: boolean`. At most one choice per card is filled: the first with `primary === true` gets the accent background and `accentInk` words (4.5:1, light and dark, checked on the drawn colours); the rest stay tinted. Anything but boolean `true` is ignored and does not reject the card. Still 1 to 6 choices (0 and 7 fall back to text), 44 pt targets, accessible name = the label, send-once then disabled, read-only sends nothing.
2. **ChatScreen `composerDisabled?: boolean`, `composerDisabledText?: string` (CX-11..CX-23).** Only boolean `true` disables (strings, numbers, objects ignored). Disabled: the input is not editable, Send is disabled even for text typed earlier, and a non-empty `composerDisabledText` is the placeholder (over `composerPlaceholder`), a visible hint line (4.5:1 on the page) and the input's `accessibilityHint` (name stays "Message"). Empty, blank or non-string text: default placeholder, no hint line. Text without `composerDisabled` is ignored. No adapter `composerState`. Stop stays available while a reply is in flight.
3. **ChatScreen `headerSlot?: ReactNode`, `hideNewChat?: boolean` (CX-24..CX-29).** With a `title`, `headerSlot` takes New chat's place on the title row (shown even on an empty chat). `hideNewChat === true` hides New chat with or without a title and leaves no Clear/Keep question. Non-boolean `hideNewChat` is ignored.
- Decided by Chase's chief of staff (Dec 2), replacing the open QA-R gaps: (a) `primary` on a `quiet` choice: primary wins and it renders filled; (b) `composerPlaceholder` while disabled with no usable `composerDisabledText`: `composerPlaceholder` is used (default "Type a message" if neither); (c) `headerSlot` with no title: the slot renders on the standalone line where New chat would be.
- Not covered (needs a device): VoiceOver/TalkBack reading of the hint, pixel layout of the hint line, large text.

## Not in this PR
Hearth or any product switching over, a real adapter, streaming over the network, markdown, attachments, voice, tool loops, multi-conversation lists, search, a server proxy template.

lint-ok: SL-6 the block has no sign-in, accounts or owner-only data; the product's proxy owns who may call the model

```spec
verdict: needs-decision
bet: Products can ship an accessible AI chat screen by wiring one adapter to their own proxy; it worked when a generated app shows a scripted fake chat with a ChoiceButtons reply on a phone with no new dependency
step: M1.1 | Controller, caps, stale-stream handling and fake adapter (pure) | CH-3..CH-13 and CH-25 green | 1 session
step: M1.2 | Component registry and validators with the three built-ins | CH-14..CH-19 green | 1 session
step: M1.3 | useChat, MessageList, Composer, ChatScreen, live region | CH-20..CH-24 green | 1 session
step: M1.4 | Export, docs page, story, HANDOFF and getting-started links | CH-1, CH-2, CH-26 green and Storybook builds | 0.5 session
criterion: CH-1 | auto | Given package.json, then exports has "./chat" and no "./chat/testing", and every file in src/chat starts with the MIT SPDX header
criterion: CH-2 | auto | Given a grep over src/chat, then 0 matches for product words, gluestack, fetch, XMLHttpRequest, WebSocket and process.env
criterion: CH-3 | auto | Given a one-reply adapter and send("hi"), then status goes idle, sending, streaming, idle and messages are 2 with the assistant text equal to the joined deltas
criterion: CH-4 | auto | Given send("   ") then send of 4001 characters then send of 4000, then the first throws ChatEmpty, the second ChatTooLong, the third succeeds
criterion: CH-5 | auto | Given a stream in progress, when send is called again, then it rejects with ChatBusy and the first reply still finishes with 2 messages
criterion: CH-6 | auto | Given a stream with 2 deltas received, when stop() is called, then the signal is aborted, the message is "stopped" with those 2 deltas and status is idle
criterion: CH-7 | auto | Given an adapter that ignores abort and yields 3 more deltas after stop() or reset(), then state does not change
criterion: CH-8 | auto | Given an adapter that throws mid-stream or emits an error event, then status is "error", state.error is a plain message and send does not throw
criterion: CH-9 | auto | Given a failed reply, when retry() is called, then the user message count stays 1 and the assistant message is replaced
criterion: CH-10 | auto | Given 4 messages and a stream, when reset() is called, then messages are 0, status is idle and the signal is aborted
criterion: CH-11 | auto | Given an assistant reply of 21 parts with maxParts 20, then 20 parts are kept plus "(more not shown)", and an empty done gives "(no reply)"
criterion: CH-12 | auto | Given an adapter that mutates its messages argument, then getState() is unchanged (0 changes) and state objects differ between deltas
criterion: CH-13 | auto | Given message text "secret-text" and a console spy, then 0 console calls, and a ChatStore save is called 1 time per finished reply
criterion: CH-14 | auto | Given register("x") twice, then the second throws and kinds() lists names in registration order
criterion: CH-15 | auto | Given an unknown kind, a bad payload, a 9 KB payload and a render that throws, then each resolves to the fallback text and none throws
criterion: CH-16 | auto | Given the text "<script>x</script>" and a payload with an "html" key, then the text is shown literally and the payload is rejected
criterion: CH-17 | auto | Given ChoiceButtons with 2 choices, when "Yes" is tapped twice, then send("Yes") is called 1 time and both buttons are disabled
criterion: CH-18 | auto | Given InfoCard with tone "loud", then it renders with tone "info", and a 601 character body falls back
criterion: CH-19 | auto | Given SimpleForm submit with name "Sam" and size "Large", then one user message "Name: Sam" and "Size: Large" on 2 lines is sent, and an empty required field blocks submit
criterion: CH-20 | auto | Given a mounted useChat that unmounts mid-stream and mounts again, then the second mount shows the same messages and 0 listeners leak
criterion: CH-21 | auto | Given every tappable control, then each has an accessibility label, a visible word and a target of at least 48
criterion: CH-22 | auto | Given every theme, mode and high-contrast set, then ink on bubble is at least 7 and accent text at least 4.5, and Easy view styles are at least 17
criterion: CH-23 | auto | Given 50 deltas in 1 second on a fake clock, then the live region updates at most 1 time and an error is announced once
criterion: CH-24 | auto | Given 500 messages, then MessageList renders without error, and given an error state ChatScreen shows a Retry button and the partial text
criterion: CH-25 | auto | Given delayMs 40 on a fake clock, then the first delta lands at 40 ms and not at 39, and a hang step ends only on abort
criterion: CH-27 | auto | Given a 360 by 640 phone with 3 short messages and the composer, then the screen is at most 1 screen tall with the Send button fully visible
criterion: CH-26 | manual | Open docs/chat/README.md and the story -> the 7 sections (proxy example, privacy note, do and don't) are present and GETTING-STARTED links to them
cut: Markdown and HTML rendering | model output as markup is the main injection risk and is not needed to prove the bet
cut: Real Claude adapter | needs a key and network, both banned in the block; the product owns the proxy
cut: Tool-use loops and attachments | not on the critical path for the first chat screen
cut: Conversation list and search | one conversation proves the bet
cut: Hearth switch-over | separate Hearth PR, merged on Chase's word
risk: Model output treated as markup or code | CH-16
risk: Screen reader re-reads every streamed delta | CH-23
risk: Stale deltas after stop or reset corrupt state | CH-7
risk: Runaway reply floods the phone | CH-11
decision: Should /chat include a real Claude adapter | No, port plus fake only; the product writes a 20-line adapter against its own proxy
decision: Is the layer exported from one entry only | Yes, ./chat only; the fake lives in the main entry and is labelled never for real use, so no ./chat/testing
decision: Are the three built-in components enough for v1 | Yes; each extra kind goes through the registry from the product
decision: Caps of 4000 characters, 20 parts and 8 KB per payload | Keep these defaults, all overridable except the payload size
handoff: qa-tdd | failing tests for CH-1..CH-25, red for the right reason, fake clock and pinned ids | red then green 3x
handoff: engineer | build M1.1 to M1.4 after the tests exist | CH-1..CH-27 green 3x
handoff: ux-reviewer | review ChatScreen, built-ins and live region wording against the accessibility contract | no P0 or P1
handoff: privacy-security | check no network, no logging, no raw markup from the model | no P0 or P1
handoff: positioning | docs page wording and the do and don't | docs page approved
```

Rollback: nothing is deployed by this PR; to undo, revert the merge commit (the layer is a new entry and nobody imports it until a product opts in).

## Decisions to review (Chase asleep; defaults taken)
1. `/chat` is AI chat (a person talking to Claude), not `/messenger`.
2. Built only on `/native` tokens, theme and kit; no gluestack import.
3. The model call is a `ChatAdapter` port; no key, no network, no fetch in the block.
4. Pure controller separate from the React bits.
5. Registry with hand-written validators and no new dependency; everything invalid falls back to plain text.
6. Built-ins: ChoiceButtons, InfoCard, SimpleForm.
7. Fake adapter in the main entry, not a `./chat/testing` export.
8. Caps: 4000 characters, 20 parts, 8 KB per payload.

Composer placeholder (CPH-1..CPH-9): `ChatScreen` takes an optional string `composerPlaceholder`, passed to `Composer` as `placeholder`; default stays "Type a message", an empty string or a non-string falls back to it, and the input's accessibility label stays "Message".
Label in name (LN-1..LN-9): a button's accessible name always contains its visible text (WCAG 2.5.3); SimpleForm's submit button is named "Sent" once saved, and `Button` never lets `text` drift from `label`.

## Late layout (CS-16..CS-19, Dec 5, from the front door's repro)
On web the content-size change fires before an appended card's own `onLayout`, so the list had no box for the card and scrolled to the end or the bubble top; later parts of a long run (idea file, Copy button) stayed below the fold. Now the list does not scroll at that moment; it waits for that card's own layout, then does one scroll that brings that card into view (same rule as CS-1/CS-2), only while the reader is still following (CS-18) and only for a just-appended card (CS-19). Real export at 360x640 through the whole run: the Copy idea file button sits at 331 to 375 px in a list spanning 194 to 503 px.
