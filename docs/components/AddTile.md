# AddTile

## What it is for
An outlined "add" tile that sits beside small items: dashed edge, no fill, a plus and a word in the accent.

```tsx
<AddTile label="Add items" onPress={add} />          // visible word "Add"
<AddTile label="Add people" text="Invite" onPress={invite} />
```

## Props
- `label` (required): the accessible name; say what is added ("Add items").
- `text`: the visible word; defaults to "Add".
- `onPress` (required).

## Do and don't
**Do** make `label` say what is added. **Don't** drop the visible word.

## Accessibility
Role `button`, named by `label`, at least 64 pt square. The plus and the word are drawn in the accent, and the word is always shown.

Standards:
- WCAG 2.2: 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: Buttons

Stories: `Tiles.stories.tsx`.
