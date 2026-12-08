# dataPrefs

## What it is for
Two data-use choices kept on this device only: autoplay (default on) and save data (null until answered). Built on `createPrefs`.

## Usage
```ts
const prefs = createDataPrefs({ kv, key: 'app.dataPrefs.v1' });
const p = await prefs.load();
if (autoplayOn(p, reduceMotion)) play();
await prefs.save({ ...p, saveData: true });
```

## Do and don't
**Do** pass the phone's reduce-motion setting to `autoplayOn`. **Don't** put an account id in the key or send it anywhere. A missing, damaged or throwing store gives the defaults, each field falls back on its own, `save` never throws and writes only the two fields.
