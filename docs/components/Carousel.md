# Carousel

## What it is for
A row of slides that you page through sideways: a few tips, a short tour, a handful of pictures. It has Previous and Next buttons, a row of dots and a "2 of 5" counter. It never moves by itself. gluestack has no carousel of its own; this is the usual "carousel" of other libraries, built on the core `ScrollView` with paging, so it needs no library.

```tsx
import { Carousel } from '@holroyd/building-blocks/native';
```

## Props
- `items`, `renderItem(item, index)`, `keyExtractor(item, index)`: the slides. Each slide is as wide as the carousel.
- `label` (required): names the region for a screen reader ("Photos").
- `index`, `onIndexChange`: give `index` to control it; leave it out and the carousel keeps its own page. `onIndexChange(next)` is called once each time the page changes, from a button or a finished swipe.
- `showArrows`: the Previous and Next buttons. Default on.
- `previousLabel`, `nextLabel`: the words on the buttons. Defaults "Previous" and "Next".
- `positionText(position, total)`: the counter and the spoken name of each slide. Default "2 of 5".
- `testID`.

## Do and don't
**Do**
- Keep each slide short and the same height, so the buttons do not jump.
- Put anything important on the first slide; people skip the rest.
- Translate the words through the three word props.

**Don't**
- Don't ask for auto-play. It is not offered: slides that move on their own are hard to read and hard to stop.
- Don't use dots as the only way to move; they are decoration. The buttons and the swipe move the page.

## Accessibility
The carousel is a region named by `label`. Each slide is a group that says "n of N"; the slides that are off screen are hidden from screen readers. Previous and Next are labelled buttons at least `minTarget` high; at an end the button is disabled but stays readable (muted words, not faded). The counter is real text and a polite live region (on iPhone the change is also announced). The dots are hidden from screen readers; the current dot is wider as well as a different color, and every dot is 3:1 against the page. With Reduce Motion the page changes without sliding. In right-to-left languages the first slide is on the right and the buttons swap sides.

Standards:
- WCAG 2.2: 1.4.11 Non-text Contrast; 2.2.2 Pause, Stop, Hide; 2.3.3 Animation from Interactions; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Page controls
- Material 3: Carousel

Stories: `src/native/stories/Carousel.stories.tsx` (Light, Dark).
