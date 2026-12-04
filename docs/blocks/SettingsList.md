# SettingsList

## What it is for
Titled groups of settings rows (a link, a toggle or a read-only value) with an optional footer action such as "Sign out" or "Delete account"; it keeps no settings, every row calls back.

```tsx
import { SettingsList } from '@holroyd/building-blocks/blocks';
<SettingsList
  sections={[{ title: 'General', rows: [
    { kind: 'link', label: 'Account', onPress: openAccount },
    { kind: 'toggle', label: 'Alerts', value: alerts, onValueChange: setAlerts },
    { kind: 'value', label: 'Language', value: 'English' },
  ] }]}
  footerAction={{ label: 'Delete account', confirm: { title: 'Delete account?', body: 'This cannot be undone.', cancel: 'Cancel', confirm: 'Delete' }, onConfirm: deleteAccount }}
/>
```

## Props
- `sections` (required): `{ title, rows }[]`. A section with no rows is skipped; no sections renders no groups.
- Row `kind: 'link'`: `label`, `onPress`, optional `value` and `disabled`. A chevron, one button.
- Row `kind: 'toggle'`: `label`, `value`, `onValueChange`, optional `disabled`. The switch shows the change at once and follows `value` when the app sends a new one.
- Row `kind: 'value'`: `label`, `value`. Read only, spoken as one line ("Language, English").
- `footerAction`: `label`, then either `onPress` (runs at once) or `confirm` (`title`, `body`, `cancel`, `confirm`) with `onConfirm`. With `confirm`, a dialog asks first; Cancel has the focus and calls nothing.
- `testID`.

## Accessibility
Each section title is a header. Every row is at least `theme.minTarget` tall, also at 200% text; words wrap and are never clipped. A disabled row is dimmed with the disabled fill and ink, cannot be focused and calls nothing. A toggle is a switch named by its label and reports checked.

Stories: `src/blocks/stories/SettingsList.stories.tsx` (Light, Dark, confirmed footer action).
