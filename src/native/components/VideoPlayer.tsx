// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// VideoPlayer: a video, full screen, opened in place over whatever screen the person was on. The app gets the file (fetching, decrypting, cleaning up
// afterwards) and hands in a `uri` and a `surface` that draws it, so this layer adds no video dependency. It starts playing with sound, because the person
// already tapped Play on the poster. Every control is a word button (Pause or Play, sound off or on, Close), on the dark palette (never pure black, which
// glares). If the file cannot be fetched or the surface fails, it says so in plain words with Try again; never a blank or spinning screen.
// It can turn sideways on iPhone and iPad; on Android it follows the app's own orientation setting and says so once in a development build.
import React, { useEffect, useState, type ComponentType } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Txt } from '../kit';
import { useTheme } from '../theme';
import { paletteFor, SPACE } from '../tokens';
import { announce } from './_internal/announce';

/** Asked of the Modal so iPhone and iPad can turn the player sideways. Only iOS reads it: Android's Modal ignores it and follows the app's own orientation. */
const ORIENTATIONS: ('portrait' | 'landscape')[] = ['portrait', 'landscape'];
/** Once per app session, not per player: the warning is about the app's setup, so saying it again adds nothing. */
let warnedAndroidOrientation = false;
function warnAndroidOrientationOnce() {
  if (warnedAndroidOrientation || Platform.OS !== 'android' || typeof __DEV__ === 'undefined' || !__DEV__) return;
  warnedAndroidOrientation = true;
  console.warn(
    "VideoPlayer: on Android, React Native's Modal ignores supportedOrientations, so the player turns sideways only if the app's own orientation setting allows it "
    + '(for example Expo\'s orientation "default", or no screenOrientation lock on the activity). This warning shows once, in development only.',
  );
}

/** A blank word is no word: the button then shows its label, so a control never draws an icon alone. */
const word = (w: string) => (w.trim() ? w : undefined);

/** What a video surface receives. The app's surface draws the video and reports back. */
export interface VideoSurfaceProps {
  uri: string;
  playing: boolean;
  muted: boolean;
  onPlayingChange: (playing: boolean) => void;
  onError: () => void;
}

export interface VideoPlayerProps {
  /** The playable file; `null` while the app is still getting it. */
  uri: string | null;
  failed?: boolean;
  onRetry: () => void;
  onClose: () => void;
  surface: ComponentType<VideoSurfaceProps>;
  errorLine?: string;
  loadingWords?: string;
  closeLabel?: string;
  closeText?: string;
  playLabel?: string;
  pauseLabel?: string;
  soundOnLabel?: string;
  soundOffLabel?: string;
  /** The visible words on the controls (translate them with their labels, so the spoken name contains the word). */
  playText?: string;
  pauseText?: string;
  soundOnText?: string;
  soundOffText?: string;
  retryLabel?: string;
  testID?: string;
}

export function VideoPlayer({
  uri, failed, onRetry, onClose, surface: Surface, errorLine = "This video can't play right now.", loadingWords = 'Getting the video ready…',
  closeLabel = 'Close the video', closeText = 'Close', playLabel = 'Play the video', pauseLabel = 'Pause the video',
  soundOnLabel = 'Turn sound on', soundOffLabel = 'Turn sound off', playText = 'Play', pauseText = 'Pause', soundOnText = 'Sound on',
  soundOffText = 'Sound off', retryLabel = 'Try again', testID,
}: VideoPlayerProps) {
  const { os, theme, highContrast } = useTheme();
  const p = paletteFor(os, true, theme, highContrast);
  // The error belongs to the file it happened on: a different file starts clean.
  const [brokenUri, setBrokenUri] = useState<string | null>(null);
  const bad = !!failed || (uri !== null && brokenUri === uri);
  // The alert role alone is not read when the line appears on iPhone or Android: announce it once on entering the error state
  // (and again only if the words change), on every platform; the web goes through the shared page region.
  useEffect(() => { if (bad) announce(errorLine, os); }, [bad, errorLine, os]);
  useEffect(() => { warnAndroidOrientationOnce(); }, []);
  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose} supportedOrientations={ORIENTATIONS}>
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={[styles.screen, { backgroundColor: p.bg }]} testID={testID}>
        <View style={styles.top}>
          <Button label={closeLabel} text={word(closeText)} icon={{ sf: 'xmark', md: 'close' }} variant="secondary" onPress={onClose} />
        </View>
        {bad ? (
          <View style={styles.center}>
            <View accessibilityLiveRegion="assertive">
              <Txt style={styles.centerText} role="alert">{errorLine}</Txt>
            </View>
            <Button variant="secondary" label={retryLabel} onPress={() => { setBrokenUri(null); onRetry(); }} />
          </View>
        ) : uri ? (
          // Keyed by the file: a new video starts playing again with sound, whatever the last one was set to.
          <Playing key={uri} uri={uri} surface={Surface} onError={() => setBrokenUri(uri)}
            labels={{ playLabel, pauseLabel, soundOnLabel, soundOffLabel, playText, pauseText, soundOnText, soundOffText }} />
        ) : (
          <View style={styles.center}><Txt>{loadingWords}</Txt></View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

function Playing({ uri, surface: Surface, onError, labels }: {
  uri: string; surface: ComponentType<VideoSurfaceProps>; onError: () => void;
  labels: {
    playLabel: string; pauseLabel: string; soundOnLabel: string; soundOffLabel: string;
    playText: string; pauseText: string; soundOnText: string; soundOffText: string;
  };
}) {
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  return (
    <>
      <View style={styles.fill}>
        <Surface uri={uri} playing={playing} muted={muted} onPlayingChange={setPlaying} onError={onError} />
      </View>
      <View style={styles.controls}>
        {playing ? (
          <Button variant="secondary" label={labels.pauseLabel} text={word(labels.pauseText)} icon={{ sf: 'pause', md: 'pause' }} style={styles.grow} onPress={() => setPlaying(false)} />
        ) : (
          <Button variant="secondary" label={labels.playLabel} text={word(labels.playText)} icon={{ sf: 'play', md: 'play_arrow' }} style={styles.grow} onPress={() => setPlaying(true)} />
        )}
        {muted ? (
          <Button variant="secondary" label={labels.soundOnLabel} text={word(labels.soundOnText)} icon={{ sf: 'speaker.wave.2', md: 'volume_up' }} style={styles.grow} onPress={() => setMuted(false)} />
        ) : (
          <Button variant="secondary" label={labels.soundOffLabel} text={word(labels.soundOffText)} icon={{ sf: 'speaker.slash', md: 'volume_off' }} style={styles.grow} onPress={() => setMuted(true)} />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.lg, padding: SPACE.xl },
  centerText: { textAlign: 'center' },
  controls: { flexDirection: 'row', gap: SPACE.md, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.md },
  grow: { flex: 1 },
});
