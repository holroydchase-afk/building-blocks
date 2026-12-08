# push

## What it is for
Push notices that open the right item: ask the phone for permission on purpose, get a token, hear about arrivals, and open the item a tap points at. Everything is a no-op on web or without a project id.

## Usage
```ts
import { push } from '@holroyd/building-blocks/platform';

const status = await push.pushStatus();           // 'granted' | 'undetermined' | 'denied' | 'off'
const token = await push.register({ ask: true }); // from a button the person pressed
push.useNotificationTaps((id) => openItem(id));   // in a component
const off = push.listenForArrivals((id, at) => log(id, at));
```
`createPush({ projectId, platformOs, notifications, dataKey })` builds the same thing with everything injected (tests need no native modules). `dataKey` defaults to `id`.

## Peers (both optional)
- `expo-constants`: gives the default `push` its project id.
- `expo-notifications`: the phone's permission prompt, token, and notice listeners.

Both are optional peer dependencies. Without them the default `push` reports `'off'` and `register` gives `null`; importing `/platform` never fails.

## Privacy
A notice's payload carries an id only. The one field read is `data[dataKey]`; nothing else of a notice (title, body, other data, identifier) is read or kept, so a payload should never carry captions, names or image URLs.

## Do and don't
**Do**
- Call `register({ ask: true })` from a button with a visible word, so the phone's prompt never appears at launch.
- Treat `null` as "no push here" and carry on.

**Don't**
- Don't call `register` with `ask: true` at launch.
- Don't put anything but an id in a payload.
