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
- `closeLabel`, `playLabel`, `pauseLabel`, `soundOnLabel`, `soundOffLabel`: the names a screen reader speaks for the buttons. A label that does not contain its button's visible word is replaced by that word, so translate each label together with its word.
- `closeText`, `pauseText`, `playText`, `soundOnText`, `soundOffText`: the visible words on Close, Pause, Play, Sound on and Sound off (defaults are those English words). A blank word shows the button's label instead, so a control never shows an icon alone.
- `retryLabel`: the Try again button's name and visible words.
- `loadingWords`: the line shown while `uri` is `null`.
- `testID`.

## Do and don't
**Do**
- Say in the error line what to do next, in plain words.
- Release any decrypted or temporary file when `onClose` runs.

**Don't**
- Don't autoplay before the person asks: open the player from a Play button.
- Don't leave a blank or spinning screen: pass `failed` when the file cannot be fetched.

## Accessibility
- Every control is a word button (Pause or Play, sound off or on, Close) at least `theme.minTarget` tall. The words are props, and each button's spoken name contains its visible word (a label without it is replaced by the word).
- It always uses the dark palette, never pure black, which glares.
- When the player fails, the error line is announced once, and again only if its words change. On iPhone and Android that is an explicit announcement; on the web the line is written into one shared, visually hidden status region (role status, polite). The line also has the alert role and sits in its own assertive live region (read by Android), apart from Try again. Close stays available in every state.
- On iPhone and iPad the player allows portrait and landscape, as far as the app's own orientation setting allows.
- On Android, React Native's Modal ignores that option (`supportedOrientations`), so the player follows the app's own orientation setting: it turns sideways when the app allows it (for example Expo's `orientation: "default"`, or no `screenOrientation` lock on the activity) and stays in the app's locked orientation otherwise. Building Blocks adds no orientation dependency; an app locked to portrait that wants sideways video unlocks it itself while the player is open. In a development build on Android the player warns once per app session to say so; production builds and other platforms stay quiet.

Standards:
- WCAG 2.2: 1.4.2 Audio Control; 2.5.3 Label in Name; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Playing video
