# Phone accessibility check (about 10 minutes)

Run on a real phone with the Building Blocks Storybook or Expo Go build. Each step names the setting, the screen and what to look for. Result per step: Looks right or Problem.

1. **Bigger text.** Settings, Display and Brightness, Text Size: slide to the maximum (Android: Font size to the largest). Open the Button, Tabs and Avatar stories. Look for: no cut-off words, tab bar grows, avatar letters on one line.
2. **Reduce Motion.** Settings, Accessibility, Motion, Reduce Motion on (Android: Remove animations). Open the Modal story, open and close it. Look for: it fades, it never snaps or slides.
3. **Smart Invert.** iPhone: Accessibility, Display and Text Size, Smart Invert on. Open the Avatar story with a photo and the ImageViewer. Look for: the screen inverts but the photos keep their real colors.
4. **Increase Contrast and Bold Text.** Turn both on. Open Button and Toast. Look for: text clearly heavier and borders clearer.
5. **Screen reader.** VoiceOver (iPhone) or TalkBack (Android) on. Open the Toast and Modal stories. Look for: each control is read with its words, the toast stays until dismissed, the Close button is found.
6. **Turn everything back off.**
