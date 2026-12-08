# Accessibility map: Apple's guidance and WCAG 2.2 against Building Blocks

Written 2026-12-03. Apple rows are VERIFIED against the Human Interface Guidelines JSON read that day (accessibility, voiceover, motion pages under `developer.apple.com/tutorials/data/design/human-interface-guidelines/`). Kit rows were read from source by search and grep; "tested" means a test in this repo proves it, "read" means only the code was read. Companion to `docs/design/STANDARDS.md`, which holds the numbers; this file maps each Apple feature to a React Native API, what the kit does, and the fix.

The standard path is the default: baseline 44 pt targets, system text scaling, system accessibility settings, WCAG 2.2 AA contrast. Easy view stays an opt-in preset on top of it (`docs/product/SPEC-EASY-VIEW-LAYER.md`).

## Findings that change earlier claims

- **The kit does not read the phone's Reduce Motion or Increase Contrast.** `ThemeProvider` takes `reduceMotion` and `highContrast` as props that default to `false`; the only `AccessibilityInfo` calls in `src` are for screen readers and announcements. `STANDARDS.md` section 8 says "Theme reads the phone's contrast setting: Meets (by code reading)"; that row was wrong. Fixed by SPEC-SYSTEM-ACCESSIBILITY.
- **Labels were capped at 150 percent.** Fixed by SPEC-SYSTEM-ACCESSIBILITY-2: `LABEL_SCALE_CAP` is now 2 (200 percent); the tab bar grows with the text, avatar initials stay on one line, and the full text is still spoken.
- **Toasts dismissed themselves after 5 seconds.** Fixed by SPEC-SYSTEM-ACCESSIBILITY-2: with a screen reader on, or an action on the toast, it stays until dismissed; otherwise the 5 second default stays.

## Vision

| Apple asks | RN API | Kit today | Status |
|---|---|---|---|
| Enlarge text at least 200 percent (Dynamic Type or custom) | `Text` scales by default; `PixelRatio.getFontScale()`; `maxFontSizeMultiplier` | Named text styles scale; body text uncapped; labels capped at 2 (`LABEL_SCALE_CAP`); tab bar grows, avatar letters stay on one line | Tested |
| Default 17 pt, minimum 11 pt type | none | Body 17, smallest style checked in type-scale tests | Tested |
| Contrast 4.5:1 up to 17 pt, 3:1 large and bold; a higher-contrast scheme with Increase Contrast | `AccessibilityInfo.isDarkerSystemColorsEnabled` (iOS), `isHighTextContrastEnabled` (Android) | Palettes tested per theme and mode; a high-contrast palette follows the phone's setting (prop overrides) | Tested |
| Prefer adaptive system colors | none in RN | Own palettes, per theme and dark mode | By design |
| Convey information with more than color | none | Not verified across components | Not checked; add a scan |
| VoiceOver labels on key elements | `accessibilityLabel` | Every control takes a required label (types) | Tested |
| Describe meaningful images; hide decorative ones | `accessibilityLabel`, `accessibilityElementsHidden`, `importantForAccessibility` | Hidden-from-reader props in 19 files | Read |
| Charts and infographics accessible | n/a | No charts yet | n/a |
| Titles and headings for navigation | `accessibilityRole="header"` | `Txt role="header"`; `ScreenHeader` | Read |
| Group related elements; reading order | `accessible`, grouping | Rows combine label and value | Read |
| Announce visible content changes | `announceForAccessibility`, live regions | 27 uses; toast and chat announce | Read |
| Rotor (headings, links) | roles | Link and header roles | Read |
| Bold Text | `AccessibilityInfo.isBoldTextEnabled` | Theme text weights step up when on | Tested |
| Reduce Transparency | `isReduceTransparencyEnabled` | Scrim turns opaque when on | Tested |
| Smart Invert, grayscale | `isInvertColorsEnabled`, `isGrayscaleEnabled`, `accessibilityIgnoresInvertColors` | Photos (Avatar, ImageViewer) opt out of Smart Invert, and a source scan fails any new `<Image>` without it; grayscale is a flag only | Tested (prop set); device check pending |

## Hearing

| Apple asks | RN API | Kit today | Status |
|---|---|---|---|
| Captions, subtitles, audio descriptions, transcripts for media | player features | The kit plays no media | n/a until a player ships |
| Pair audio cues with haptics | `expo-haptics` | Haptics in `/platform`; used on actions | Read |
| Do not rely on sound alone | n/a | Toasts and errors are visual and announced | Read |

## Mobility

| Apple asks | RN API | Kit today | Status |
|---|---|---|---|
| Controls 44 pt (28 pt minimum), about 12 pt padding around bezeled controls | `minHeight`, `hitSlop` | `minTarget` 44, read by components; tested | Tested |
| Simple gestures; a button alternative to every gesture | `accessibilityActions` | `SwipeableRow` has a screen-reader alternative; sliders and rating have actions | Read |
| Voice Control: label matches visible words | label equals visible text | "Label in Name" shipped (PR 88) | Tested |
| Switch Control, Full Keyboard Access | focus order, `focusable`, web focus ring | Focus ring token and tests; native keyboard focus not verified | Partly; web tested |
| Do not override system shortcuts | n/a | Nothing overridden | Read |

## Cognitive

| Apple asks | RN API | Kit today | Status |
|---|---|---|---|
| Minimize time-boxed UI; prefer explicit dismissal | n/a | Toast stays until dismissed with a screen reader on or an action; else 5 s | Tested |
| Let people control audio and video playback; no unprompted autoplay | n/a | `autoplayOn` pref honors Reduce Motion | Read |
| Reduce Motion: cut repeating and zoom animation, tighten springs, swap translations for fades, avoid animating blur | `AccessibilityInfo.isReduceMotionEnabled`, `reduceMotionChanged` | `motion(kind)` gives 0 duration when the prop is set; the theme reads the setting; `motion('fade')` keeps its duration; no movement animation runs, ImageViewer fades; Progress and Skeleton stop pulsing | Tested |
| Dim Flashing Lights | none in RN | Nothing flashes | n/a |
| Assistive Access | a separate system scene | Not supported | Out of scope |

## Phone setting to kit behavior

| Phone setting | What the kit does |
|---|---|
| Reduce Motion | Every motion kind is 0 ms except `fade` (opacity); Modal fades instead of snapping. No translate, scale or loop runs; ImageViewer fades in; Progress and Skeleton show a static placeholder. |
| Increase Contrast | The high-contrast palette is used (prop overrides). |
| Bold Text | Text weights step up one level. |
| Reduce Transparency | The scrim is opaque. |
| text size | Text scales with the phone; labels and icons scale up to 200 percent (`LABEL_SCALE_CAP` 2), then stop. Tab bar grows, avatar letters stay on one line. |
| screen reader | Toasts stay until dismissed and show a Close button. |
| Smart Invert | Photos keep their real colors (`accessibilityIgnoresInvertColors`); the rest of the screen inverts. |
| grayscale | Exposed on the theme as a flag only; no change in look. |

## Android notes

- **TalkBack:** read through `AccessibilityInfo.isScreenReaderEnabled`; roles and labels map to TalkBack. Live regions are read once; specifics not device-tested.
- **font scale:** Android allows a font scale above 2 (up to 2 in current settings, more through developer options); labels stop at 2, body text is uncapped.
- **high text contrast:** `isHighTextContrastEnabled` drives the high-contrast palette.
- **animator duration scale:** Android's setting (0 turns animations off) is what React Native reports as Reduce Motion; the kit follows it the same way.

## Dark mode and contrast in both modes

Apple: support both appearances, check contrast in both. Tested per theme and mode (`parityPalettes`, `themes` tests).

## Plan

1. SPEC-SYSTEM-ACCESSIBILITY (this PR series): read Reduce Motion, Increase Contrast, Bold Text, Reduce Transparency and the screen reader from the phone; expose font scale; defaults follow the phone, props override.
2. Done (SPEC-SYSTEM-ACCESSIBILITY-2): fades under Reduce Motion; toast timing rule; label scale cap to 2.
3. Done (`systemAccessibilityScan.test.ts`): a conformance scan over every component: label and role on every pressable, target size, no `allowFontScaling={false}`, hidden decorative images.
4. Correct `STANDARDS.md` section 8 once each row changes.

Not verified and not claimed: Android TalkBack device behavior, exact Android font scale limits, Material numeric contrast (see `STANDARDS.md`).
