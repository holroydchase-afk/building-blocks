# SPEC-SYSTEM-ACCESSIBILITY-2: motion, toast timing, text size to 200 percent, conformance scan

Why: follows SPEC-SYSTEM-ACCESSIBILITY (merged, #93). The theme now knows the phone's settings; components must act on them (docs/design/ACCESSIBILITY-MAP.md, rows marked Gap). Easy view is untouched.

## Design
1. `LABEL_SCALE_CAP` becomes 2 (Apple asks for at least 200 percent). `iconSize` and every `maxFontSizeMultiplier={LABEL_SCALE_CAP}` follow. Fixed-size containers (tab bar, avatar, badges) must not clip at 2: grow, wrap or truncate with the full text still spoken. Golden token files are regenerated.
2. A `'fade'` motion kind: `theme.motion('fade')` keeps its short duration when Reduce Motion is on (opacity changes are what Apple asks for); every other kind stays 0.
3. Under Reduce Motion, no component runs a translate or scale animation; where an entrance or exit animated by movement, it uses an opacity fade instead (components using translate or scale today: ImageViewer, Progress, SwipeableRow, Skeleton, Accordion, kit.tsx). Pulses and shimmer (Skeleton) stop; the static placeholder stays.
4. Toast: when the theme's `screenReader` is true, or the toast has an `action`, it does not self-dismiss; it stays until dismissed and has a visible close control (the existing `closeLabel`, default "Close"). Rule shared with the states spec (CS-21, CS-22): a screen reader keeps it; else an explicit `durationMs` wins; else an action or danger tone stays and a plain info toast lasts 5 s. Otherwise the 5 second default stays.
5. A conformance scan (a jest source scan, one file) over `src/native/components`, `src/chat` and `kit.tsx`: no `allowFontScaling={false}` except the two STAMP_MARK date-stamp texts in kit.tsx (fixed-size artwork, required by TYPE-8); a Pressable with `accessible={false}` (the two scrims) is exempt; every `Pressable` has `accessibilityRole`; every `Pressable` has an accessible name (label prop, `accessibilityLabel`, or visible text child); no hard-coded `minHeight`/`minWidth`/`height`/`width` under 44 on a Pressable except through `theme.minTarget` or a documented allowlist in the test with a reason each. Reuse `parityScans.test.ts` helpers instead of duplicating.
6. Docs: update status rows in `docs/design/ACCESSIBILITY-MAP.md`, add a "phone setting to kit behavior" table (Reduce Motion, Increase Contrast, Bold Text, Reduce Transparency, text size, screen reader, Smart Invert and grayscale exposed only), and Android notes (TalkBack, font scale, high text contrast, animator duration scale). Update STANDARDS.md.
7. No new dependency.

```spec
verdict: ready
bet: with Reduce Motion, a screen reader or 200 percent text, no component moves, times out or clips; proved by tests that set the theme flags
step: M2.1 | LABEL_SCALE_CAP 2 and fade motion kind | AX-1, AX-2 green | 0.5 session
step: M2.2 | Reduce Motion fades in the six components | AX-3 green | 1 session
step: M2.3 | Toast timing rule | AX-4 green | 0.5 session
step: M2.4 | Conformance scan and doc updates | AX-5, AX-6 green, suite 3x | 1 session
criterion: AX-1 | auto | Given LABEL_SCALE_CAP, then it is 2 and iconSize(16, 3) is 32
criterion: AX-2 | auto | Given reduceMotion true, then theme.motion('fade').duration is above 0 and theme.motion('base').duration is 0
criterion: AX-3 | auto | Given reduceMotion true, when ImageViewer, Progress, SwipeableRow, Skeleton or Accordion animate, then 0 transform animations with a non-zero duration run
criterion: AX-4 | auto | Given screenReader true or a toast with an action, then the toast is still shown after 5000 ms and has a Close button; given neither, then it is gone after 5000 ms
criterion: AX-5 | auto | Given the source scan, then it finds 0 allowFontScaling false and 0 Pressables without a role or a name
criterion: AX-6 | auto | Given the map doc, then 0 rows for these items still say Gap
risk: scale 2 clips fixed-size tab bar or avatar text | AX-1
risk: golden token files change | AX-1
risk: the states thread edits the same component files | AX-3
cut: Smart Invert and grayscale looks | exposed as flags only
decision: Should a toast with a screen reader on ever time out? | no, stay until dismissed
handoff: qa-tdd | failing tests for AX-1..AX-6 | red for the right reason
```
