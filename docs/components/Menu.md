# Menu

## What it is for
A popup list of actions behind one trigger (a "More" button on a card or row). On a phone the actions appear in a bottom sheet; on the web and on tablets in a panel anchored to the trigger. It closes after an action. gluestack calls the phone form an `Actionsheet` and the web form a `Menu`. `MenuRow` is a different thing: a list row, not a popup.

```tsx
import { Menu } from '@holroyd/building-blocks/native';
```

## Props
- `trigger` (required): `{ label, icon? }` for a standard trigger, or a function `(open) => ReactNode` to draw your own.
- `items` (required): `{ label, icon?, onPress, tone?: 'danger', disabled? }` or the string `'separator'`.
- `disabled`: the trigger cannot be opened and reads as disabled; a standard trigger turns muted (a trigger you draw yourself is yours to dim).
- `label`: the menu's name (the sheet's name, and the trigger's name when you draw it yourself; default: the standard trigger's label, or "Menu" for a trigger you draw).
- `closeLabel`: the Close button's words (default "Close").
- `defaultOpen`: start open (a story or a test that must show the list); ignored when `disabled`.
- `open`: controlled; whether the menu is open. With it, the menu opens and closes only through `onOpenChange`.
- `onOpenChange(open)`: called when the menu asks to open or close (a tap, Escape, a choice, a press outside).
- `header`: words above the list, not part of it (who is signed in); not a button and not reached by the arrow keys.
- `triggerHint`: the trigger's spoken hint (default "menu").
- `testID`: the trigger's id; items are `<id>-item-<index>`, separators `<id>-separator-<index>`.

## Do and don't
**Do**
- Put the destructive action last, after a separator, with `tone="danger"`.
- Use words for every item; an icon only decorates.
- Give a custom trigger a `label` so it has a name.

**Don't**
- Don't hide the only way to do something in a menu.
- Don't nest menus.
- Don't use it for choosing a value (use Select).

## Accessibility
The trigger is a button named by its label, with its hint (`triggerHint`, default "menu") and whether the menu is open: `expanded` on iOS and Android, `aria-haspopup="menu"` and `aria-expanded` on the web. Items are buttons (menu items on the web, where a disabled item carries `aria-disabled`), at least `theme.minTarget` tall, each with its word; a disabled item stays readable and does nothing. A danger item is drawn in the theme's `dangerText`, which is 4.5:1 on the surface in every theme and mode, and by its word, not colour alone. Separators are the Divider component, hidden from screen readers. The list always has a visible Close; Escape or a press outside closes it and, on the web, focus returns to the trigger. ArrowDown, ArrowUp, Home, End move between enabled items, Enter runs one and typing a letter jumps to a match.

Standards:
- WCAG 2.2: 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 2.1.1 Keyboard; 2.4.3 Focus Order; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Menus
- Material 3: Menus; Bottom sheets

Stories: `src/native/stories/Menu.stories.tsx` (Light, Dark).
