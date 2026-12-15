# VideoPlayer

## What it is for
A video, full screen, opened in place over the screen the person was on. The app fetches the file (and decrypts or cleans it up afterwards) and hands in a `uri` and a `surface` that draws it, so this layer adds no video dependency. It starts playing with sound, because the person already tapped Play on the poster.

```tsx
import { VideoPlayer, type VideoSurfaceProps } from '@holroyd/building-blocks/native';
```

## Props
- `uri` (required): the playable file; `null` while the app is still getting it, which shows `loadingWords`.
- `surface` (required): a component that receives `{ uri, playing, muted, onPlayingChange, onError }`, draws the video with the app's own engine, and reports back.
- `failed`, `errorLine`: when the app cannot get the file. A surface error shows the same line and Try again.
- `onRetry` (required): runs when Try again is pressed.
- `onClose` (required): closes the player.
- `closeLabel`, `closeText`, `playLabel`, `pauseLabel`, `soundOnLabel`, `soundOffLabel`, `retryLabel`, `loadingWords`: the words.
- `testID`.

## Do and don't
**Do**
- Say in the error line what to do next, in plain words.
- Release any decrypted or temporary file when `onClose` runs.

**Don't**
- Don't autoplay before the person asks: open the player from a Play button.
- Don't leave a blank or spinning screen: pass `failed` when the file cannot be fetched.

## Accessibility
- Every control is a word button (Pause or Play, sound off or on, Close) at least `theme.minTarget` tall.
- It always uses the dark palette, never pure black, which glares.
- The error line is an alert, and Close stays available in every state.
- It turns with the phone, in portrait and landscape.

Standards:
- WCAG 2.2: 1.3.4 Orientation; 1.4.2 Audio Control; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Playing video
