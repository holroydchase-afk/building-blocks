# VideoPoster

## What it is for
A video shown as its still picture with a visible Play word. Where the poster has nothing else to open, the whole poster is one Play button. Where tapping the picture opens something else (a post, a gallery), the picture opens that and a separate Play button sits over its corner.

```tsx
import { VideoPoster } from '@holroyd/building-blocks/native';
```

## Props
- `image` (required): the poster picture, drawn by the app.
- `onPlay` (required): starts the player.
- `onOpen`, `openLabel`: the picture opens something else; Play becomes its own button.
- `still`: the picture only, with nothing to press.
- `playLabel` (default "Play video"), `playText` (default "Play"), `style`, `testID`.

## Do and don't
**Do**
- Fetch only the poster picture up front; load the video when Play is pressed.
- Use `still` where a surrounding viewer already draws its own Play button.

**Don't**
- Don't nest the two buttons: they are siblings so a screen reader reaches both.
- Don't hide the Play word; an icon alone is not enough.

## Accessibility
- The Play word sits on its own dark backing (72 percent black) with white text, so it reads on any frame: about 9:1 even over a white frame, above the 4.5:1 minimum.
- Both buttons are labelled and at least `theme.minTarget` tall.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Playing video
- Material 3: Buttons
