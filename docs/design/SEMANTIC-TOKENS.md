# Semantic tokens: roles, CSS and Figma

Surface and foreground role names (`primary` with `primary-foreground`) over the existing palettes, so web code, design files and components can name a job instead of a raw colour key. Nothing here is a new colour: each role is one entry in the `SEMANTIC_ROLES` table in `src/native/semantic.ts`, and the CSS, JSON, Figma payload and the table below are all generated from or tested against it.

```ts
import { semanticFor } from '@holroyd/building-blocks/native';
const c = semanticFor('web', /* dark */ false, 'avocado', /* high contrast */ false);
c['primary']; c['primary-foreground'];
```

The arguments, in order:

1. `os`: `'ios'`, `'android'` or `'web'`. The roles come out the same on all three today; the argument exists so the answer can differ per platform later.
2. `dark`: `true` for dark mode, `false` for light.
3. `theme`: one of `paper`, `avocado`, `pomegranate`, `blood-orange`, `kiwi`, `fig`, `dragon-fruit`, `watermelon`, `beet`, `red-cabbage` (the `THEME_NAMES` list). Default `paper`; an unknown name gives Paper.
4. `high`: `true` for the high-contrast set, `false` for standard.

It returns an object of role name to colour string (hex, or `rgba(...)` for `overlay`).

Which to use: in React Native code, or anywhere you already hold the theme, mode and contrast setting in JavaScript, call `semanticFor`. In a web page styled with CSS, use the `var(--bb-*)` variables from `semantic.css`, which follow `data-theme`, `data-mode` and `data-contrast` on the html element without any script.

## Which role for which job

- Page and panels: `background` for the page; `card` for a panel on it; `raised` for a surface lifted above a card; `popover` for menus and floating panels; `inverse` for a dark-on-light flip such as a toast. Text on each is its `-foreground` partner.
- Actions: `primary` for the main button (text `primary-foreground`); `secondary` for a quieter button; `muted` for a calm background with `muted-foreground` for secondary text; `accent` for a selected or highlighted row.
- Status: `destructive`, `success`, `warning`, `info` for a solid fill with its `-foreground`; the `-soft` tint for a banner background; the `-text` role for status words on the page.
- Form controls: `input` for a field's outline, `placeholder` for hint text, `disabled` with `disabled-foreground` for inactive controls, `track` and `track-on` for a switch.
- Edges and focus: `border` for a quiet divider, `border-strong` when an edge must be seen, `ring` for the keyboard focus ring, `overlay` for the dimmer behind a sheet.

## The 43 roles (Paper, standard contrast)

The values are Paper light and Paper dark. The other nine themes change the values, never the names, so do not treat this hex column as the palette. The last column says which palette entry each role reads: bare names such as `ink` or `accentInk` are keys of the base `Colors` palette in `src/native/tokens.ts`; names starting `extras.` are keys of the extra palette described in `TOKENS-EXTRA.md`. This column is mainly for maintainers.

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
| `success-foreground` | #FFFFFF | #000000 | onDanger (reused on purpose: it is white in light and black in dark, and that pair is 4.5:1 on `success`) |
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
| `disabled` | #F3F2ED | #1C1A17 | extras.disabledFill (half way from `fill` to the page) |
| `disabled-foreground` | #8D8B87 | #676662 | extras.disabledInk eased toward ink until 3:1 on the disabled fill and the page (derived) |
| `placeholder` | #5C564E | #B2ACA2 | extras.placeholder |
| `overlay` | rgba(0,0,0,0.45) | rgba(0,0,0,0.45) | scrim (a dimmer behind sheets; NOT the popover surface) |
| `raised` | #FFFFFF | #25221F | extras.raised |

Notes:
- `accent` is the subtle selected fill, not the brand colour. The brand colour is `primary`.
- `overlay` is the dimmer (scrim) behind sheets and dialogs. It is not `popover`, which is a surface.
- `border` is a quiet decorative hairline (exempt from the 3:1 rule for non-text marks). The 3:1 duty sits on `border-strong`, `input`, `ring`, `track` and `track-on`.
- `disabled-foreground` is 3:1 on `disabled` and the page; inactive controls are exempt from 4.5:1.
- Every foreground role is at least 4.5:1 on its surface, in all 40 sets (10 themes, light and dark, standard and high contrast); so are the status text roles on the page and `placeholder`. `border-strong`, `input`, `ring` and `track` are 3:1. `border` is a decorative hairline with no contrast promise. Roles with no foreground (`overlay`, `raised`, the `-soft` tints) are not pairs. Tests enforce all of this.

## Getting the files

The package exports the generated files, so a bundler can import them:

```css
@import '@holroyd/building-blocks/semantic.css';
```

`@holroyd/building-blocks/semantic-tokens.json` resolves the same way. The Figma payload is not shipped; build it with `npm run build:figma` (`docs/design/FIGMA.md`). Without a bundler, copy the file from `docs/design/` into your project and link it. These exports are new (Dec 3 2026) and have not been tried from a published package yet.

## CSS

`docs/design/semantic.css` declares the roles as `--bb-<role>` variables for every theme, using the same selectors as `themes.css`: `data-theme` on the html element, `data-mode="dark"` or `"light"` to force a mode (otherwise the device decides), and `data-contrast="more"` for the high-contrast set. No name is shared with `themes.css`, so both files can load together.

```css
.button { background: var(--bb-primary); color: var(--bb-primary-foreground); border: 1px solid var(--bb-border-strong); }
.button:disabled { background: var(--bb-disabled); color: var(--bb-disabled-foreground); }
.card { background: var(--bb-card); color: var(--bb-card-foreground); }
.banner-error { background: var(--bb-destructive-soft); color: var(--bb-destructive-text); }
```

To use another prefix, call `semanticCss({ prefix: 'app' })` (lowercase letters, digits and hyphens; anything else falls back to `bb`). Regenerate the files with `UPDATE_TOKENS=1 npx jest src/native/__tests__/semantic`. `semantic-tokens.json` holds the same roles for all 40 sets plus motion (with the six recipes), space, radius, target, z and state.

## Names in other systems

These mappings are as we read both systems on Dec 3 2026, from memory. They were not re-verified against the current shadcn/ui or Untitled UI documentation, so check a name before relying on it.

| shadcn/ui | Ours | Difference |
|---|---|---|
| background, foreground | `background`, `foreground` | same |
| card, card-foreground | `card`, `card-foreground` | same |
| popover, popover-foreground | `popover`, `popover-foreground` | same |
| primary, primary-foreground | `primary`, `primary-foreground` | same |
| secondary, secondary-foreground | `secondary`, `secondary-foreground` | same |
| muted, muted-foreground | `muted`, `muted-foreground` | same |
| accent, accent-foreground | `accent`, `accent-foreground` | ours: a soft selected fill, not a hover colour |
| destructive | `destructive`, `destructive-foreground` | ours adds `destructive-soft` (a tint for error banners) and `destructive-text` |
| border, input, ring | `border`, `input`, `ring` | `border` is the hairline; `input` and `ring` are 3:1 against the page in ours (we have not checked shadcn's) |
| chart, sidebar | none | not included |

| Untitled UI idea | Ours |
|---|---|
| Primary / brand colour and its text | `primary`, `primary-foreground` |
| Secondary and tertiary surfaces | `secondary`, `muted`, `raised` |
| Border primary and secondary | `border-strong`, `border` |
| Error, warning, success and their soft backgrounds | `destructive`, `warning`, `success` with `-soft` and `-text` |
| Disabled fill and text | `disabled`, `disabled-foreground` (ours dims by 40 percent, `STATE.disabledOpacity`, unchanged here; we have not checked what Untitled UI uses) |
| Focus ring | `ring` |

## What differs from shadcn

- Every foreground role is tested at 4.5:1 or better on its surface in all 40 sets (see Notes for the 3:1 roles).
- Status colours come with `-soft` (a tinted surface) and `-text` (readable on the page).
- There are no hover or pressed roles per surface yet; `STATE` and `paletteExtrasFor` hold those.

## theme.semantic

`useTheme()` also returns `theme.semantic`: every role above as a colour string for the active theme, mode, platform and contrast setting (the same values as `semanticFor`). Without a `ThemeProvider` it is Paper light.

```tsx
const { semantic } = useTheme();
<View style={{ backgroundColor: semantic.primary }}><Text style={{ color: semantic['primary-foreground'] }}>Save</Text></View>
```

See also `FIGMA.md` for the Figma variables payload.
