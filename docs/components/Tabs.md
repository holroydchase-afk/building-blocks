# Tabs

## What it is for
In-screen tabs: a strip of tabs that switches between a few views of one screen ("Inbox", "Sent", "Drafts"), with an optional panel under it. For the app-level bar at the bottom of the screen use the App tab bar, not this. gluestack and most web kits call it Tabs.

```tsx
import { Tabs } from '@holroyd/building-blocks/native';
```

## Props
- `tabs` (required): `{ key, label, icon?, badge?, disabled? }[]`. A `disabled` tab says so to screen readers, takes no press, shows the muted disabled ink (not faded) and is skipped by the arrow keys, Home and End. `badge` is a count; 0, negative or not-a-number shows nothing, over 99 reads "99+".
- `value` (required): the active tab's key. A value that matches no tab leaves every tab unselected.
- `onChange` (required): called with the key when a tab is tapped or chosen with the keyboard.
- `variant`: `underline` (default, a line under the active tab) or `segmented` (a pill track like Chip's look).
- `renderPanel`: draws the active tab's content. Only the active tab is ever drawn.
- `testID`: on the strip. Tabs get `<testID>-tab-<key>` and the panel `<testID>-panel`.

## Do and don't
**Do**
- Keep labels short; the strip scrolls sideways when it overflows.
- Keep two to five tabs on a phone.

**Don't**
- Don't use it to move between screens of the app (use the App tab bar).
- Don't put different data in tab labels that changes under the reader; a badge is the only moving part.

## Accessibility
The strip is a `tablist`, each tab a `tab` with `selected`, the panel a `tabpanel` named by its tab. A badge is spoken after the name ("Inbox, 3"). The active tab is shown by a heavier word plus an underline or a filled pill, never colour alone. Every tab is at least `theme.minTarget` (44) tall with no fixed height, text scales with the phone and nothing is cut to one line. Active and inactive words read at 4.5:1 on their fill in every theme and mode. On the web the left and right arrows move and select (wrapping, flipped in right-to-left), Home and End go to the ends, and only the active tab is in the tab order. A focused tab shows a 2 pt outline just inside its edge. On the filled active pill of the segmented style the outline is the colour of the pill's words, 3:1 or more against the accent fill; everywhere else (inactive tabs, and the underline style) it is the theme's focus-ring colour, 3:1 against the page and the segmented track. iOS and Android draw no outline.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 2.1.1 Keyboard; 2.4.7 Focus Visible; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Segmented controls
- Material 3: Tabs

Stories: `src/native/stories/Tabs.stories.tsx` (Light, Dark).
