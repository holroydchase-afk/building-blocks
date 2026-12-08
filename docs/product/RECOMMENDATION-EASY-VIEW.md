# Recommendation: fold Easy view into a density preset, keep it, stop calling it the accessibility tier

For Chase, Dec 3. Nothing was deleted or changed by this note. Chase's call is to retire or keep; this is the evidence and a recommendation.

## What Easy view is today
- One preset, 3 lines (`src/easy-view/index.ts`): 48 pt targets, a type set where every style is 17 or more, and a roomier layout. It is opt-in (`ThemeProvider preset`); the base kit reads only `minTarget`, `type` and `roomy`, never the name.
- It is used by two products (the first consuming app and a second product's older-user screen). It was built for an older audience, never user-tested and not optimized (Chase, Dec 2).
- Cost of keeping it: the preset itself is trivial; the cost is the second test tier (every component tested at 44 and at 48) and the repo rule that calls it an accessibility tier.

## What the standard path covers, and what it does not
Standard path, every component by default: 44 pt targets (Apple's default; WCAG AAA 44, AA 24), text that scales with the phone's size setting, 4.5:1 contrast, VoiceOver labels and roles, and, after SPEC-SYSTEM-ACCESSIBILITY, the phone's Reduce Motion, Increase Contrast, Bold Text and Reduce Transparency.
Not covered by the standard path: a larger default size for people who never opened Settings. A person who has not turned on Larger Text gets body 17 pt, which is Apple's default. That is the one real thing Easy view adds.

## Recommendation
1. **Keep the preset, retitle it.** Call it a density preset ("Larger, roomier"), not an accessibility tier. Apple and WCAG do not require 48 pt or 17 pt minimum on every style; claiming it as accessibility invites a reviewer to ask why the baseline is not enough.
2. **Reword the repo rule** in CLAUDE.md: the contract is the baseline (label, 44 pt, scaling, 4.5:1, system settings). The preset is tested for sizes only, not given its own contrast tier.
3. **Do not invest further** until real use says it matters. The first consuming app's beta users are the test: if they do fine with the phone's own Larger Text on the standard path, retire the preset; if they ask for bigger controls, it earns its place.
4. **Retire only after** both products have moved to the standard path or their own scale. The first consuming app has an open intake asking it to check sizes before it takes the next version.

## Not decided here
Whether to remove the `easyView` boolean shim (deprecated since the preset layer shipped). It is harmless; leave it until the products stop passing it.
