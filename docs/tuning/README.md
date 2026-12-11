# Tuning kit

`@holroyd/building-blocks/tuning`: live knobs, one store for the chosen values, and an export. Spec: `docs/product/SPEC-TUNING-KIT.md`.

The core is pure (no React, no network). Describe a screen as a spec of knobs, then:

```ts
import { createTuning, exportValues, describeTuning, applyValues } from '@holroyd/building-blocks/tuning';

const spec = { knobs: [
  { id: 'air', label: 'Air', kind: 'number', min: 0, max: 1, step: 0.1, default: 0.5 },
  { id: 'brand', label: 'Brand colour', kind: 'color', default: '#aabbcc' },
] };
const t = createTuning(spec);
t.set('air', 0.8);                       // true; a refused value returns false and changes nothing
exportValues(spec, t.get(), 'css');      // ":root { --air: 0.8; --brand: #AABBCC; }"
```

- Knob kinds: `option`, `number` (clamps, snaps to the step grid), `toggle`, `color`, `appearance`, `viewer`. Ids are kebab-case and unique; a bad spec throws at creation.
- `exportValues` formats: `json`, `css`, `tokens`. Only values are exported, never labels.
- `describeTuning(spec)` gives an agent the knob list as plain JSON; `applyValues(store, json)` sets many values and returns the ids it refused.
- `normalizeHex` and `checkReadability` (with `READABILITY_RULES`: ink 7, accent 4.5, edge 3) reuse the kit's `contrast`.

## Parts (React Native, built on `/native`)

Each part is controlled (value in, change out) and takes a `testID`.

```tsx
import { OptionTabs, AppearanceSwitch, LiveSlider, EasyViewSwitch, useTuningValue } from '@holroyd/building-blocks/tuning';

<LiveSlider label="Air" value={air} onChange={setAir} min={0} max={100} step={10} unit="%" defaultValue={50} />
```

- `OptionTabs`: one labelled button per option, one selected, with the group label shown as a caption above it (still the accessible name); renders nothing, caption included, with no options.
- `AppearanceSwitch`: Light, Dark, Same as my phone (`words` overrides each); `onChange` gets the key.
- `LiveSlider`: the `Slider`'s own row shows the label once with the value and unit, spoken with its unit, and a compact Reset button at the trailing edge (named "Reset <label>", off at the default).
- `EasyViewSwitch`: a labelled `Switch`; it only reports presses and never turns Easy view on by itself.
- `useTuning(store)` and `useTuningValue(store, id)`: `useSyncExternalStore` bindings; refused or same-value sets cause no re-render.

## Panel parts (PR C)

Also controlled, each with a `testID`; built on `/native` and the parts above. Copying takes an `onCopy(text) => boolean | Promise<boolean>`; without one it uses `navigator.clipboard.writeText` on the web and reports false elsewhere. Nothing touches the network.

```tsx
import { createTuning, TuningPanel, PhoneFrame } from '@holroyd/building-blocks/tuning';

const store = createTuning(spec);
<TuningPanel spec={spec} store={store} swatches={['#1E1B17', '#F7F7F4']} />
<PhoneFrame><MyScreen /></PhoneFrame>
```

- `ColorField`: a hex box named by its label, quick swatches ("Use #112233") and a "Copy hex" button. A line beside it (live region) says "Copied #AABBCC" or "Couldn't copy. Allow clipboard access and try again."; `onCopied` is still told. A valid hex is reported once, normalized to `#AABBCC`; anything else shows "Not a colour like #1A2B3C" and is never reported.
- `RoleMapper`: a `ColorField` per role, with one word line per pair from `checkReadability`: "Words colour on Page colour: Pass 7.4:1 (needs 4.5:1)", "... Too faint 3.1:1 (needs 4.5:1)" or "Pick <colour label> first". Two roles that check each other share one line, under the last field of the pair; an `against` that is not a role keeps its id.
- `ViewerSwitch`: who is looking (default name "Who is looking"); `onChange(id, easyView)`, `easyView` false when absent.
- `ResetExport`: Reset all, Copy as CSS, Copy as JSON, then "Copied CSS", "Copied JSON" or "Couldn't copy" in words.
- `PhoneFrame`: a non-interactive box 390 wide (or `width`), named "Phone preview" (or `label`).
- `TuningPanel({ spec, store, swatches?, roles?, onCopy?, preview? })`: an optional `preview` first (the phone frame being tuned; the stories keep it sticky on the web so a change is seen where it is made), then one control per knob kind (option, number, toggle, color, appearance, viewer), then `ResetExport` wired to `store.reset()` and `exportValues`. With `roles`, colour knobs named by a role show in the `RoleMapper` with their word lines instead of alone. Stories: `Tuning/Panel` (Light, Dark, and a design tester assembled only from a spec).
