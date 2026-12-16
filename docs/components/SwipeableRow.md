# SwipeableRow

## What it is for
A list row that reveals actions (Archive, Delete) when swiped. A swipe is never the only way to reach them. gluestack has no direct match; the common name is "swipeable row".

```tsx
import { SwipeableRow } from '@holroyd/building-blocks/native';
```

## Props
- `children`: the row's own content.
- `actions` (required): `{ label, onPress, tone?: 'danger' }[]`. Each is a button with its words.
- `moreLabel`: name of the "More" button, default "More".
- `showMore`: show "More" always. It already shows with a screen reader and on the web; React Native cannot detect switch access, so an app that supports it should set this.
- `testID`.

## Behavior
- Swipe left (right in right-to-left languages) to reveal the actions; past halfway it stays open, otherwise it snaps back.
- Pressing an action calls its `onPress` once and closes the row.
- "More" opens and closes the same buttons without a swipe.
- Built on core `PanResponder` and `Animated`; no gesture library. With Reduce Motion the row snaps without animation.
- The row sits on the page colour so the buttons stay hidden until revealed; use it on the page, or in a card of the same colour.

## Do and don't
**Do**
- Keep actions to two or three, with plain words.
- Put the most dangerous one last and give it `tone="danger"`.

**Don't**
- Don't put buttons or links inside the row: a screen reader reads the content as one item.
- Don't rely on the swipe in your instructions to people.

## Accessibility
Every action is also a screen reader custom action on the row (VoiceOver rotor, TalkBack actions menu), named by its label. A "More" button (44 pt or taller) appears with a screen reader, on the web, or with `showMore`; it reports whether the actions are showing: `expanded` on iOS and Android, `aria-expanded` on the web. Revealed buttons are at least `theme.minTarget` tall with visible words; danger text on its fill is 4.5:1 in every theme and mode. On the web the More button and the revealed buttons are in the tab order. A focused button shows a 2 pt ring on its edge, the same width as the clear edge it has at rest, so focusing does not move the words. On the More button the ring is the theme's focus-ring colour, 3:1 against the page. On a revealed button, which is filled with the accent or danger colour, the ring is the colour of the button's words, so it is 3:1 or more against that fill in every theme and mode. iOS and Android keep their own focus look.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 2.1.1 Keyboard; 2.4.7 Focus Visible; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Lists and tables
- Material 3: Lists

Stories: `src/native/stories/SwipeableRow.stories.tsx` (Light, Dark).
