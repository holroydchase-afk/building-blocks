# Design standards the kit is held to

Fetched 2026-12-01 from primary pages in the session that wrote this file. Each value is tagged:

- **VERIFIED**: read on the primary page named (URL given).
- **UNVERIFIED**: not read on a primary page; the reason is given. Do not quote it as a standard.

Grading rules that use this file: `docs/product/SPEC-TOP-BAR-RUBRIC.md` in studio-agents (branch `claude/project-thread-7wocle`), rules TBR-R1 (meeting the standard is full marks, exceeding earns nothing) and TBR-R2 (elder-oriented sizing belongs to an opt-in layer, not the base kit).

## 1. Touch and pointer targets

| Value | Source | Tag |
|---|---|---|
| WCAG 2.2 SC 2.5.8 Target Size (Minimum), Level AA: at least 24 by 24 CSS px, unless spacing (24 px round badge not intersecting another target), equivalent control, inline, user-agent, or essential | https://www.w3.org/TR/WCAG22/ | VERIFIED |
| WCAG 2.2 SC 2.5.5 Target Size (Enhanced), Level AAA: at least 44 by 44 CSS px, with exceptions | https://www.w3.org/TR/WCAG22/ | VERIFIED |
| Apple HIG: "a button needs a hit region of at least 44x44 pt" (60x60 in visionOS) | https://developer.apple.com/tutorials/data/design/human-interface-guidelines/buttons.json | VERIFIED |
| Apple HIG Accessibility: iOS default control size 44x44 pt, **minimum 28x28 pt**; about 12 pt padding around bezeled elements, about 24 pt around unbezeled | https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json | VERIFIED |
| Android: "set the minimum size to 48dp"; Material components add padding to reach 48 dp when interactive; `minimumInteractiveComponentSize` reserves 48 dp of layout space | https://developer.android.com/develop/ui/compose/accessibility/api-defaults | VERIFIED |
| Material components source: `m3expressive_btn_min_height` and `_min_width` are 48dp ("Enforce the min touch target size") | https://raw.githubusercontent.com/material-components/material-components-android/master/lib/java/com/google/android/material/button/res/values/dimens.xml | VERIFIED |
| m3.material.io accessible-design page (48dp text) | https://m3.material.io/foundations/designing/structure returned only a title (script-rendered); the Android page above links to it as the source | UNVERIFIED on m3.material.io itself |

Reading: 44 pt is Apple's rule of thumb and default; the hard floor is 28 pt. WCAG AA is 24 CSS px; 44 is AAA. Android's figure is 48 dp. A kit meets the standards at 44 on iOS and 48 on Android; anything larger is not required.

## 2. Text size and scaling

| Value | Source | Tag |
|---|---|---|
| Apple iOS/iPadOS default text 17 pt, minimum 11 pt | accessibility.json and typography.json (same HIG paths) | VERIFIED |
| Apple Dynamic Type: Body 17 pt/22 leading at Large; 14 pt at xSmall, 23 pt at xxxLarge, 53 pt at AX5; avoid Ultralight/Thin/Light | https://developer.apple.com/tutorials/data/design/human-interface-guidelines/typography.json (first 100k chars read) | VERIFIED |
| Apple: "Ideally, give people the option to enlarge text by at least 200 percent" | accessibility.json | VERIFIED |
| WCAG 1.4.4 Resize Text, AA: up to 200 percent without loss of content or functionality | https://www.w3.org/TR/WCAG22/ | VERIFIED |
| WCAG 1.4.12 Text Spacing, AA: line height 1.5, paragraph spacing 2, letter spacing 0.12, word spacing 0.16 (times font size) | https://www.w3.org/TR/WCAG22/ | VERIFIED |
| Material 3 default type scale on Android: body large 16/24, body medium 14/20, body small 12/16, label small 11/16 (sp) | https://developer.android.com/develop/ui/compose/designsystems/material3 | VERIFIED |
| Android font scaling is non-linear and follows the system setting | https://developer.android.com/develop/ui/compose/accessibility/scalable-content | VERIFIED |
| Android maximum system font scale number (for example 200 percent) | not on any page read | UNVERIFIED |

Reading: there is no standard minimum body size of 17 on Android; 16 sp is Material's body large. 17 pt is Apple's default, not an accessibility minimum.

## 3. Contrast

| Value | Source | Tag |
|---|---|---|
| WCAG 1.4.3 (AA): 4.5:1 normal text, 3:1 large text | https://www.w3.org/TR/WCAG22/ | VERIFIED |
| WCAG 1.4.11 Non-text Contrast (AA): 3:1 against adjacent colors | https://www.w3.org/TR/WCAG22/ | VERIFIED |
| Apple: Accessibility Inspector uses WCAG AA: up to 17 pt 4.5:1, 18 pt 3:1, bold 3:1; offer higher contrast when Increase Contrast is on | accessibility.json | VERIFIED |
| Apple Dark Mode: "no lower than 4.5:1"; "strive for 7:1, especially in small text"; check both appearances; test Increase Contrast and Reduce Transparency | https://developer.apple.com/tutorials/data/design/human-interface-guidelines/dark-mode.json | VERIFIED |
| Material: color roles and tonal palettes are "selected to meet accessibility requirements"; pair on-primary with primary | https://developer.android.com/develop/ui/compose/designsystems/material3 | VERIFIED (qualitative only) |
| Material numeric contrast ratios | the page gives none | UNVERIFIED |

## 4. Focus visibility

| Value | Source | Tag |
|---|---|---|
| WCAG 2.4.7 Focus Visible (AA): keyboard focus indicator is visible | https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html | VERIFIED |
| WCAG 2.4.11 Focus Not Obscured (Minimum) (AA): focused component not entirely hidden by author-created content | https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html | VERIFIED |
| WCAG 2.4.13 Focus Appearance (AAA): at least a 2 CSS px perimeter, 3:1 between focused and unfocused pixels | https://www.w3.org/TR/WCAG22/ (read via summary, not quoted verbatim) | VERIFIED (level and values) |
| Apple and Material focus-ring specifics | no primary page read | UNVERIFIED |

Note: WCAG 2.2 removed none of this; 2.4.13 is AAA only, so a 2 px, 3:1 ring is good practice, not a requirement.

## 5. Reduced motion

| Value | Source | Tag |
|---|---|---|
| WCAG 2.3.3 Animation from Interactions (AAA): motion animation triggered by interaction can be disabled unless essential | https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html | VERIFIED |
| Apple: when Reduce Motion is on, reduce automatic and repetitive animation (zooming, scaling, peripheral motion); tighten springs, replace x/y/z transitions with fades, avoid animating blurs | accessibility.json | VERIFIED |
| Apple Motion: make motion optional; never the only way to convey information | https://developer.apple.com/tutorials/data/design/human-interface-guidelines/motion.json | VERIFIED |
| Android and Material reduce-motion behavior (animator scale, remove-animations setting) | no page read | UNVERIFIED |

## 6. Dark mode

| Value | Source | Tag |
|---|---|---|
| Apple: support both appearances; avoid an app-specific appearance setting; use adaptive system colors; check contrast in both | dark-mode.json | VERIFIED |
| Android Compose: follow `isSystemInDarkTheme()`; separate light and dark color schemes; dark-theme elevation uses tonal overlays from the primary color | https://developer.android.com/develop/ui/compose/designsystems/material3 | VERIFIED |

## 7. Safe areas

| Value | Source | Tag |
|---|---|---|
| Apple: respect system-defined safe areas, margins and guides so hardware (Dynamic Island) and bars do not obstruct content | https://developer.apple.com/tutorials/data/design/human-interface-guidelines/layout.json | VERIFIED |
| Android edge-to-edge and window-inset rules | not read | UNVERIFIED |

## 8. What this kit does

Kit facts below were read from `src/native/theme.ts` and component sources by search, not by running the kit; "not confirmed" means the code was not read closely enough to certify.

| Area | Standard (section) | Kit today | Status |
|---|---|---|---|
| Minimum target | iOS 44 pt hit region (1); Android 48 dp (1); WCAG AA 24 px (1) | `minTarget` is 44 (`BASE_TARGET`) at baseline, 48 (`MIN_TARGET`) only when the opt-in Easy view is on | **Gap**: Android baseline should be 48 per Material. Proposed: baseline 48 on Android, 44 on iOS; keep Easy view as a separate layer (TBR-R2) |
| Text scales | Dynamic Type, 200 percent (2) | Text uses named styles and scales; labels carry `maxFontSizeMultiplier` (`LABEL_SCALE_CAP`) | **Gap to check**: a cap on labels may stop short of 200 percent (WCAG 1.4.4); confirm the cap value and test at 200 percent |
| Body size | iOS 17 default; Material 16 sp body large (2) | Body 17 | Meets |
| Text contrast 4.5:1 | WCAG AA, Apple (3) | Palette helpers and a `contrast` function; contrast tests exist per theme, mode and contrast setting | Meets (suite not re-run here) |
| Non-text contrast 3:1 | WCAG 1.4.11 (3) | Controls and focus ring colors derived per theme | Not confirmed |
| Higher-contrast setting | Apple Increase Contrast (3) | `ThemeProvider` follows the phone's Increase Contrast / high text contrast, Bold Text, Reduce Transparency, screen reader and text size by default (`followSystem`; an explicit prop wins), via `src/native/systemAccessibility.ts` | Meets (SA-1..SA-12 tests) |
| Focus visible | WCAG 2.4.7 AA (4) | Focus ring color token, rings in tab bar and inputs | Meets on read components; **Gap**: 2.4.11 (not obscured) has no test |
| Reduced motion | Apple, WCAG 2.3.3 (5) | `motion(kind)` returns duration 0 when Reduce Motion is on; the theme reads the phone's setting by default | Meets for durations; **Gap**: Apple also asks for fades instead of translations; spinners and carousels not confirmed |
| Dark mode | Apple, Android (6) | Themes with dark mode; follows system scheme | Meets |
| Safe areas | Apple layout (7) | Tab bar, image viewer and toast reference safe areas | Meets on those; Android insets UNVERIFIED |
| Android reduce-motion, edge-to-edge, focus ring specifics | (4)(5)(7) | n/a | UNVERIFIED standards, so no claim either way |

## 9. Notes for the rubric thread (places this differs from or adds to `SPEC-TOP-BAR-RUBRIC.md`)

- The rubric cites this file as `docs/design/standards.md`; the file is `docs/design/STANDARDS.md`. Align the path.
- TBR-R1 says Apple HIG gives the target; the verified fact is that 44 pt is the *default* and 28 pt the *minimum*, so a kit at 44 is above Apple's floor but exactly at Apple's rule of thumb. Score 44 iOS and 48 Android as full marks; do not penalize 44 on iOS.
- WCAG AA only requires 24 px; 44 is AAA. The rubric's "AA met" lane should not read 44 as an AA requirement.
- Accessibility lane "text scales": verified standard is 200 percent (WCAG 1.4.4, Apple); the rubric's large-text screenshots should be taken at 200 percent.
- Claims to avoid until verified: any Material numeric contrast, Android max font scale, Android reduce-motion behavior, m3.material.io 48 dp wording.
