# FeedCard

## What it is for
One post as a compact card, like a standard photo feed: a round face with initials and the author, an optional More button, the media, one row of reactions, the words (title, caption, when), and a comment area (the newest comment, See all, a reply box). The app owns the data, the comments and every menu; this is the shell of slots, so one card reads the same wherever it is used. There are no lines between posts: the author's face is the divider.

```tsx
import { FeedCard } from '@holroyd/building-blocks/native';
```

## Props
- `author`, `when` (required) and `faceText` (default: the first letters of the first two words of the author).
- `media` (required): whatever the app draws, such as a `Mosaic` or a `VideoPoster`.
- `onMore`, `moreLabel` (default "Post options"): the More button shows only with `onMore`.
- `reactions`: `{ items: { id, glyph, label, count? }[], mine, onPress(id) }`. Each is a button named "label, count"; the count shows only above zero.
- `title`, `caption`, `extra`: the words, and a quiet line under the time such as who can see it.
- `latest`, `commentCount`, `onSeeAll`, `seeAllLabel(count)`, `reply`: the comment area. See all shows past one comment.
- `testID` (default `feed-card`; the head is `<testID>-head`).

## Do and don't
**Do**
- Put a word on every reaction (`label`); the glyph is decoration.
- Keep the latest comment to one, and open the rest from See all.

**Don't**
- Don't make the card itself tappable: its parts are the buttons.
- Don't add counts the app cannot back up; a zero count is hidden.

## Accessibility
- The round face is hidden from screen readers; the author's name is read instead.
- Reactions are buttons with the selected state (on the web, `aria-pressed`: true on the one that is `mine`, false on the others), at least `theme.minTarget` tall; the author line stays on one line.
- The More button is named by `moreLabel` and each reaction by its `label` (and count), so no icon or glyph is the only name.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Material 3: Cards
