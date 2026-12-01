# Divider

## What it is for
A 1 pt separator line, optionally with a word centered in it ("or").

```tsx
import { Divider } from '@holroyd/building-blocks/native';
<Divider />   <Divider label="or" />   <Divider orientation="vertical" />
```

## Props
- `inset`: indent from the start side by `SPACE.md` (flips in right-to-left).
- `label`: a word between two lines. Horizontal only.
- `orientation` (default `'horizontal'`): `'vertical'` is a full-height rule.
- `testID`.

## Do and don't
**Do**
- Use it to group related content when spacing alone is not enough.

**Don't**
- Don't use it as the only thing that tells two sections apart; give each a heading.

## Accessibility
A plain divider is decoration: no role, no label, hidden from screen readers. A labelled divider exposes its word as ordinary scalable text (muted ink, 4.5:1), never as a control.

What gluestack calls it: Divider.

Stories: `src/native/stories/Divider.stories.tsx` (Light, Dark).
