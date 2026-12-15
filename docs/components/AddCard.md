# AddCard

## What it is for
An empty card that is one big button. A tap anywhere (the tinted 4:3 spot, the lines below, the padding) calls `onPress`. A disc with `icon` and the `title` sit in the spot.

```tsx
<AddCard label="Add items" title="Add items" icon={{ sf: 'plus', md: 'add' }} onPress={add} inSpot={<DateStamp />}>
  {ruledLines}
</AddCard>
```

## Props
- `label` (required): the accessible name.
- `title` (required): the visible words in the spot.
- `icon` (required): `{ sf, md }` symbol names drawn in the disc.
- `onPress` (required): called by a tap anywhere on the card.
- `inSpot`: rides in the spot's corner (for example a `DateStamp`). `children`: drawn below the spot.
- `cardStyle`, `testID`, `spotTestID`.

## Do and don't
**Do** put decoration in `inSpot` or `children`; it is inside the one button. **Don't** put a second control inside.

## Accessibility
One `button` named by `label`. The disc is 52 pt (60 in Easy view) and the symbol does not grow; the title grows with text size. No fixed height, so words are never cut. A press shrinks the card to 0.98 for 120 ms unless Reduce Motion is on.

Standards:
- WCAG 2.2: 1.4.4 Resize Text; 2.3.3 Animation from Interactions; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: Cards

Stories: `Tiles.stories.tsx`.
