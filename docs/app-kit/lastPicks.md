# lastPicks

## What it is for
Remembers the last choices a person made from a list so the next screen can preselect them, for that person only.

## Usage
```ts
const picks = createLastPicks({ kv, keyPrefix: 'app.lastPicks.v1' });
await picks.save(userId, ['a', 'b']);
await picks.load(userId, availableIds); // only ids still available, order kept
```

## Do and don't
**Do** pass the ids that exist right now, so removed ones drop out. **Don't** share a value between people: the key is `${keyPrefix}.${userId}`. Nothing throws; damaged or missing data gives an empty list.
