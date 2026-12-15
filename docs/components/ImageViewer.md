# ImageViewer

## What it is for
A full-screen look at one picture of several, with Previous and Next, zoom and Close. Swipe, pinch, double tap and drag down all work, and each has a visible button beside it. gluestack has no image viewer; it is the usual "lightbox" of a gallery app. Built on react-native's own `Modal` for now; it should move to our `Modal` after that lands.

```tsx
import { ImageViewer } from '@holroyd/building-blocks/native';

<ImageViewer visible={open} items={pictures} index={i} onIndexChange={setI} onClose={() => setOpen(false)} />
```

## Props
- `visible`, `onClose`.
- `items`: `{ id, source, label }[]`. `label` is required: it is what a screen reader says the picture shows.
- `index`, `onIndexChange(i)`: the app owns which picture is open. An out-of-range index is clamped.
- `closeLabel`, `previousLabel`, `nextLabel`, `zoomInLabel`, `zoomOutLabel`: the words (defaults "Close", "Previous", "Next", "Zoom in", "Zoom out").
- `panLeftLabel`, `panRightLabel`, `panUpLabel`, `panDownLabel`: the pan buttons shown while zoomed (defaults "Pan left", "Pan right", "Pan up", "Pan down"). "Pan left" shows more of the left side of the picture.
- `counterText(position, total)`: default "2 of 5".
- `testID` (default `viewer`).

## Do and don't
**Do**
- Write a label that describes the picture, not its file name.

**Don't**
- Don't rely on the gestures: the buttons are the guaranteed way.

## Accessibility
The viewer is a modal `dialog` (`accessibilityViewIsModal`, `aria-modal`) named by the current picture's label; Android back and Escape (web) close it. The picture is an `image` with its label. Close, Previous, Next, Zoom in and Zoom out are visible buttons of at least `theme.minTarget`; Previous and Next at the ends, and the zoom button that would change nothing, are marked disabled but stay fully readable. Controls use the dark palette of the theme on a dark backdrop (at least 4.5:1) in light and dark alike. Zoom is two steps through `pinchZoom`. On iPhone a change of picture is announced ("Green hill, 3 of 3"), because VoiceOver ignores live regions. The viewer opens and closes with a fade (opacity only), also with Reduce Motion on. While a picture is zoomed, four more buttons (Pan left, Pan right, Pan up, Pan down) move it a quarter of the screen per press, so moving around needs no drag; the one pointing at an edge already reached is marked disabled but stays readable. Dragging still works too, and Zoom out brings the whole picture back. There are no arrow-key shortcuts on the web; the pan buttons are reached with Tab.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 1.4.3 Contrast (Minimum); 2.5.1 Pointer Gestures; 2.5.7 Dragging Movements; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Image views; Modality
- Material 3: Dialogs

Stories: `src/native/stories/ImageViewer.stories.tsx` (Light, Dark).
