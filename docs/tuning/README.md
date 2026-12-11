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

- `OptionTabs`: one labelled button per option, one selected; renders nothing with no options.
- `AppearanceSwitch`: Light, Dark, Same as my phone (`words` overrides each); `onChange` gets the key.
- `LiveSlider`: "label: value unit" always visible, a `Slider` spoken with its unit, and a Reset button (off at the default).
- `EasyViewSwitch`: a labelled `Switch`; it only reports presses and never turns Easy view on by itself.
- `useTuning(store)` and `useTuningValue(store, id)`: `useSyncExternalStore` bindings; refused or same-value sets cause no re-render.
