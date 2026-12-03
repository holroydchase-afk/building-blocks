# Semantic tokens: roles, CSS and Figma

Surface and foreground role names (`primary` with `primary-foreground`) over the existing palettes, so web code, design files and components can name a job instead of a raw colour key. Nothing here is a new colour: each role is one entry in the `SEMANTIC_ROLES` table in `src/native/semantic.ts`, and the CSS, JSON, Figma payload and the table below are all generated from or tested against it.

```ts
import { semanticFor } from '@holroyd/building-blocks/native';
const c = semanticFor('web', /* dark */ false, 'avocado', /* high contrast */ false);
c['primary']; c['primary-foreground'];
```

The result is the same on iPhone, Android and web. An unknown theme gives Paper.

## The 43 roles (Paper, standard contrast)

The values are Paper light and Paper dark. The last column says which palette entry each role reads.

| Role | Paper light | Paper dark | Comes from |
|---|---|---|---|
| `background` | #F7F7F4 | #131210 | bg |
| `foreground` | #1E1B17 | #F1EEE8 | ink |
| `card` | #FFFFFF | #1C1A17 | surface |
| `card-foreground` | #1E1B17 | #F1EEE8 | ink |
| `popover` | #FFFFFF | #2D2B28 | extras.overlay (the raised surface) |
| `popover-foreground` | #1E1B17 | #F1EEE8 | ink |
| `primary` | #AD371D | #FF8A65 | accent |
| `primary-foreground` | #FFFFFF | #000000 | accentInk |
| `secondary` | #EFECE5 | #24221E | fill |
| `secondary-foreground` | #1E1B17 | #F1EEE8 | ink |
| `muted` | #EFECE5 | #24221E | fill |
| `muted-foreground` | #5C564E | #B2ACA2 | muted |
| `accent` | #F2EAE5 | #3D281F | extras.selectedFill (subtle selected fill, not the brand colour) |
| `accent-foreground` | #1E1B17 | #F1EEE8 | ink |
| `destructive` | #B3261E | #E8605A | danger |
| `destructive-foreground` | #FFFFFF | #000000 | onDanger |
| `inverse` | #1E1B17 | #F1EEE8 | extras.inverseSurface |
| `inverse-foreground` | #F7F7F4 | #131210 | extras.inverseInk |
| `destructive-soft` | #F2E8E5 | #3D1B18 | extras.dangerSoft |
| `destructive-text` | #B3261E | #FF453A | dangerText |
| `success` | #1C6E31 | #7DD394 | safe |
| `success-foreground` | #FFFFFF | #000000 | onDanger (white in light, black in dark) |
| `success-soft` | #E8EDE6 | #263528 | safeSoft |
| `success-text` | #1C6E31 | #7DD394 | safe |
| `warning` | #8A5300 | #FFB454 | extras.warning |
| `warning-foreground` | #FFFFFF | #000000 | extras.onWarning |
| `warning-soft` | #EFECE3 | #3D2F1C | extras.warningSoft |
| `warning-text` | #8A5300 | #FFB454 | extras.warningText |
| `info` | #0B5CAD | #8CC4FF | extras.info |
| `info-foreground` | #FFFFFF | #000000 | extras.onInfo |
| `info-soft` | #E6ECEF | #29323B | extras.infoSoft |
| `info-text` | #0B5CAD | #8CC4FF | extras.infoText |
| `border` | #E3DED4 | #2E2B27 | line (quiet hairline, decorative) |
| `border-strong` | #928E87 | #696661 | extras.edge |
| `input` | #928E87 | #696661 | extras.edge |
| `ring` | #AD371D | #FF8A65 | extras.focusRing |
| `track` | #928E87 | #65625D | extras.track |
| `track-on` | #AD371D | #FF8A65 | extras.trackOn |
| `disabled` | #EFECE5 | #24221E | extras.disabledFill |
| `disabled-foreground` | #898783 | #6E6D69 | extras.disabledInk eased toward ink until 3:1 on the disabled fill and the page (derived) |
| `placeholder` | #5C564E | #B2ACA2 | extras.placeholder |
| `overlay` | rgba(0,0,0,0.45) | rgba(0,0,0,0.45) | scrim (a dimmer behind sheets; NOT the popover surface) |
| `raised` | #FFFFFF | #25221F | extras.raised |

Notes:
- `accent` is the subtle selected fill, as in shadcn, not the brand colour. The brand colour is `primary`.
- `overlay` is the dimmer (scrim) behind sheets and dialogs. It is not `popover`, which is a surface.
- `border` is a quiet decorative hairline (exempt from the 3:1 rule for non-text marks). The 3:1 duty sits on `border-strong`, `input`, `ring`, `track` and `track-on`.
- `disabled-foreground` is 3:1 on `disabled` and the page; inactive controls are exempt from 4.5:1.
- Every foreground pair, the three status text roles (and `success-text`) on the page, and `placeholder` are 4.5:1 or better in all 40 sets (10 themes, light and dark, standard and high contrast). Tests enforce it.

## CSS

`docs/design/semantic.css` declares the roles as `--bb-<role>` variables for every theme, using the same selectors as `themes.css`: `data-theme` on the html element, `data-mode="dark"` or `"light"` to force a mode (otherwise the device decides), and `data-contrast="more"` for the high-contrast set. No name is shared with `themes.css`, so both files can load together.

```css
.button { background: var(--bb-primary); color: var(--bb-primary-foreground); border: 1px solid var(--bb-border-strong); }
.card { background: var(--bb-card); color: var(--bb-card-foreground); }
```

To use another prefix, call `semanticCss({ prefix: 'app' })` (lowercase letters, digits and hyphens; anything else falls back to `bb`). Regenerate the files with `UPDATE_TOKENS=1 npx jest src/native/__tests__/semantic`. `semantic-tokens.json` holds the same roles for all 40 sets plus motion (with the six recipes), space, radius, target, z and state.

## Names in other systems

| shadcn/ui | Ours | Difference |
|---|---|---|
| background, foreground | `background`, `foreground` | same |
| card, card-foreground | `card`, `card-foreground` | same |
| popover, popover-foreground | `popover`, `popover-foreground` | same |
| primary, primary-foreground | `primary`, `primary-foreground` | same |
| secondary, secondary-foreground | `secondary`, `secondary-foreground` | same |
| muted, muted-foreground | `muted`, `muted-foreground` | same |
| accent, accent-foreground | `accent`, `accent-foreground` | different meaning of use: ours is the subtle selected fill, not a hover colour |
| destructive | `destructive`, `destructive-foreground` | shadcn has one colour; ours adds a foreground, `destructive-soft` and `destructive-text` |
| destructive-soft | `destructive-soft` | different: shadcn has none; ours is a soft tint for error banners |
| border, input, ring | `border`, `input`, `ring` | `border` is the hairline; `input` and `ring` are 3:1 against the page |
| chart, sidebar | none | not included |

| Untitled UI idea | Ours |
|---|---|
| Primary / brand colour and its text | `primary`, `primary-foreground` |
| Secondary and tertiary surfaces | `secondary`, `muted`, `raised` |
| Border primary and secondary | `border-strong`, `border` |
| Error, warning, success and their soft backgrounds | `destructive`, `warning`, `success` with `-soft` and `-text` |
| Disabled fill and text | `disabled`, `disabled-foreground` (Untitled UI dims by 50 percent; ours is 40 percent, `STATE.disabledOpacity`, unchanged here) |
| Focus ring | `ring` |

## What differs from shadcn

- Every role has a tested contrast pair in all 40 sets; shadcn does not promise this.
- Status colours come with `-soft` (a tinted surface) and `-text` (readable on the page).
- There are no hover or pressed roles per surface yet; `STATE` and `paletteExtrasFor` hold those.

See also `FIGMA.md` for the Figma variables payload.
