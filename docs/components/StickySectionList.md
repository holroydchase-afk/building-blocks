# StickySectionList

## What it is for
A list in titled sections whose headers stay at the top while their section scrolls. gluestack calls it `SectionList`. Sections with no items are skipped.

```tsx
import { StickySectionList } from '@holroyd/building-blocks/native';
```

## Props
- `sections` (required): `{ key, title, data }[]`.
- `renderItem` (required): `({ item, index, section }) => element`.
- `keyExtractor` (required): `(item, index) => string`.
- `stickyHeaders`: default true.
- `testID`: each header is `<testID>-header-<section key>`.

## Do and don't
**Do**
- Keep titles short; they are headings in a screen reader's heading list.

**Don't**
- Don't pass your own header styling; the header sits on the solid page color so rows never show through it.

## Accessibility
The list is role `list`. Each section header is a `header` named by its title, so sections show in a screen reader's heading list. On the web every row and every section header sits inside a list item, so the list holds only list items (a screen reader's item count includes the headers); on iOS and Android the rows are not list items. Headers are in the body ink on the page color (4.5:1 in every theme and mode). Header text scales with the phone's text size.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 1.4.4 Resize Text; 2.4.10 Section Headings
- Apple HIG: Lists and tables
- Material 3: Lists

Stories: `src/native/stories/StickySectionList.stories.tsx` (Light, Dark).
