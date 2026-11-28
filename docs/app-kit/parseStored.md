# parseStored

## What it is for
Reading JSON from storage without trusting it. Old, hand-edited or half-written values fall back to your defaults instead of crashing the app.

## Usage
```ts
const isPrefs = (v: unknown): v is { big: boolean } => typeof v === 'object' && v !== null && typeof (v as { big?: unknown }).big === 'boolean';
const prefs = parseStored(await storage.getItem('prefs'), isPrefs, { big: false });
```
The schema is a type guard or anything with a zod-style `safeParse` (its `data` is returned).

## Do and don't
**Do** pass a complete fallback. **Don't** expect it to throw: bad JSON, a failed schema and a throwing schema all return the fallback.
