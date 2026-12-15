# Link

## What it is for
Underlined accent text that opens a web address or runs a handler.

```tsx
import { Link } from '@holroyd/building-blocks/native';
<Link href="https://example.com" external>Visit our site</Link>
<Link onPress={openDetails}>Read the details</Link>
```

## Props
- `children` (required): the words, a string.
- Exactly one of `onPress` or `href` (a type error otherwise). `href` opens through `Linking.openURL`; the library makes no network call of its own.
- `external`: adds "opens in browser" to the spoken label.
- `tone` (default `'accent'`, or `'ink'`).
- `inline`: for a link beside other items in a row (it cannot wrap inside a paragraph of text); keeps the line height and reaches the target size with `hitSlop`. Without it the link is a block at least `theme.minTarget` tall.
- `testID`.
- `disabled`: no press, nothing on press, reported to screen readers as disabled; muted words (never faded), still underlined. A disabled link with `href` does not open it.

## Do and don't
**Do**
- Make the words say where it goes ("Privacy policy"), not "click here".

**Don't**
- Don't rely on color alone: the underline is always drawn.
- Don't use it for an action that changes data; use a `Button`.

## Accessibility
Role `link`, name = the words. Underlined, and accent text is 4.5:1 on the page and on a card in every theme and mode. On the web it has the focus ring and Enter activates it.

What gluestack calls it: Link.

Standards:
- WCAG 2.2: 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 2.1.1 Keyboard; 2.4.7 Focus Visible; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons

Stories: `src/native/stories/Link.stories.tsx` (Light, Dark).
