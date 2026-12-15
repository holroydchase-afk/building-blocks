# AppTabBar

## What it is for
The floating bar at the bottom of an app: one icon and one word per section, a count on a tab, and room left for the screens above it. It steps aside while a text field is focused, so the keyboard never covers the field. gluestack has no tab bar of its own; React Navigation's bottom tabs are the closest. For tabs inside a screen use `Tabs`.

```tsx
import { AppTabBar } from '@holroyd/building-blocks/native';

<AppTabBar tabs={tabs} value={section} onChange={setSection}>
  <Screen>...</Screen>
</AppTabBar>
```

## Props
- `tabs`: `{ key, label, icon, badge? }[]`. `icon` is an `Icon` (`{ sf, md }`). `badge` is a count; 0, missing or not a number draws nothing.
- `value`: the key of the selected tab.
- `onChange(key)`.
- `iconOnly`: draw no words (default `false`). Only an app that chooses this gets icon-only; the spoken names stay.
- `children`: the screens. They sit inside `TabBarSpaceContext`, so a `Screen` leaves room for the bar (the bar's height plus two `SPACE.lg` and the bottom inset; 0 while the bar is hidden).
- `testID` (default `tabs`): the bar; each tab is `<testID>-<key>`, its count `<testID>-<key>-badge`.

Needs a `SafeAreaProvider` above it (as `Screen` does).

## Do and don't
**Do**
- Keep labels to one short word; they stop growing at 2x (200 percent) text size, and the bar grows taller to hold them.
- Give every tab a real label even with `iconOnly`: it is the spoken name.

**Don't**
- Don't use more than five tabs.
- Don't put the bar inside a scrolling area: it floats over the screen.

## Accessibility
The bar is a `tablist`; each tab has role `tab`, a `selected` state and the label as its name ("Inbox, 3" when there is a count: the full count, even when 99+ is drawn). The selected tab shows an accent word and icon on a filled pill, not colour alone; selected and unselected are at least 4.5:1 on the bar in every theme and mode. Targets are at least `theme.minTarget`. Words use the standard type scale and stop at `LABEL_SCALE_CAP`. The bar sits above the bottom safe area. It hides while any field using `useTypingField` (Field, SearchField, Textarea) is focused and returns 250 ms after the field is left.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Tab bars
- Material 3: Navigation bar

Stories: `src/native/stories/AppTabBar.stories.tsx` (Light, Dark, IconOnlyLight).
