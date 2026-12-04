# Component site feedback

Running list of Chase's feedback on the Building Blocks site (the Storybook at chaseholroyd.com/building-blocks/). Collecting only: an entry here is **not a go to build**. Work starts only when Chase says go (scores and feedback are not a go).

Chase's current ratings (Dec 3): site about 5/10, components about 4/10.

How to read an entry: what he likes or dislikes, the reference, how ours compares today, and a status.

Statuses: `collected` (no go yet), `go` (Chase said build it), `done`.

## F1. Contents rail that follows the menu's shape and tracks the active section

- Date: Dec 3, 10:40 PM ET. Status: `collected`.
- Reference: "Contents" table of contents on the Adapt page. Tamagui docs (Chase confirmed Dec 3, 10:57 PM, with a full Checkbox page screenshot showing the same rail).
- What he likes: a thin line runs down the left of the list, steps in and curves to follow the nested items, and a bright marker slides to the section you are reading (scroll spy). He called the experience beautiful.
- What the reference shows: short plain headings in a column; sub-items (API reference children) are indented with a smaller type size; the line bends in at each nesting level; the active heading is brighter and bold with the marker beside it.
- How ours compares: our docs pages have no on-page contents rail configured (nothing for it in `.storybook/`), so there is nothing to scroll along and no active-section marker. Not checked against the live site, only the repo's Storybook config.
- Note for later: it is likely custom on their docs site, not a Tamagui library component, so it would be our own small piece (SVG or CSS path plus an IntersectionObserver), not an install.

## F2. One page per component, only high-level groups in the left menu

- Date: Dec 3, 10:55 PM ET. Status: `collected`.
- References (screenshots): React Native Reusables, the black screenshots (groups Getting started, Blocks, Components; each component is one flat entry such as "Aspect Ratio"; the page has a title, one-line description, Preview/Code tabs, Platform picker, previous/next arrows); Tamagui, the Checkbox page, confirmed by Chase (groups Base, Forms; one entry per component, a "Copy-paste / Styled" switch, a version picker, "Copy markdown", "Open llms.txt", "Copy prompt"); Untitled UI (collapsible groups, flat entries, "On this page" rail on the right, Preview/Code tabs, CLI/Manual install tabs, breadcrumb, search, dark-mode toggle).
- What he likes: the menu shows only high-level categories (Blocks, Forms and so on) and one line per component, like "Button". Everything about a component lives on one scrollable page, and nobody shows the lower levels (the sub-pages or variants) in the menu.
- How ours compares: ours is the stock Storybook sidebar with a light theme. Groups are Native, Chat and Blocks, and each component expands to its own stories (Light, Dark, Easy view, error and so on), so the menu shows the lower levels the others hide. We order the top groups in `.storybook/preview.tsx` and have no custom sidebar.
- His message was cut off after "then at the bottom it says" (the end of the page); the rest is still to come.

## F3. Details on the reference pages worth noting

- Date: Dec 3, 10:55 PM ET. Status: `collected` (observations from his screenshots, not requests).
- Each page opens with a title, one plain sentence and quick links, then the live preview with Preview/Code tabs.
- Right rail on the page: contents or "On this page" with a marker on the active heading (see F1); Tamagui adds Copy markdown, Open llms.txt and Copy prompt above it.
- Install choice as tabs (CLI or Manual) on the page.
- Dark, high-contrast look with one accent colour; a floating "Build your app" bar from the last screenshot (a promo, probably not wanted).

## F4. Untitled UI and React Native Reusables share a layout

- Date: Dec 3, 10:56 PM ET. Status: `collected`.
- Chase's observation: the two have very similar layouts (left menu of groups with one line per component, one long page per component, an on-page contents rail on the right, Preview/Code tabs). Untitled UI is the screenshot we have; React Native Reusables is the black Aspect Ratio and menu screenshots (see F2).
- Why it matters: this is the pattern to compare ours against, since two of the references agree on it.

## F5. Dark mode

- Date: Dec 3, 10:56 PM ET. Status: `collected`.
- Chase's words: "the dark mode", after saying the black screenshots are React Native Reusables. Read as: he likes the dark look of those pages (black page, white title, grey text, one accent colour). If he means something else, this entry needs correcting.
- How ours compares: our Storybook chrome is white only (`.storybook/manager.ts`, base light); components have Dark stories, but the site itself has no dark theme or toggle.

## F6. Tamagui page chrome (full-page screenshot, Dec 3, 10:57 PM ET)

- Status: `collected` (observations, not requests).
- Top bar: theme toggle, search, GitHub link, version picker, logo centred, then Core, Components, Theme.
- Left menu: small groups (Base, Forms) that collapse, one line per component, active one marked with a bar.
- Page: big title, grey subtitle, one plain sentence, a Copy-paste / Styled switch, a live preview with Show code, a features checklist, a version picker with View source, View on npm and Report an issue.
- Right: Copy markdown, Open llms.txt, Copy prompt, then the Contents rail (F1). Here the rail's line bends in at each nesting level, down to a third level.

## F7. Untitled UI Checkbox page (Dec 3, 10:57 PM ET)

- Status: `collected` (Chase sent it with just "untitled"; observations, not requests).
- Light theme reference (the others are dark). Top: breadcrumb (Base components > Components > Checkboxes), search, dark-mode toggle, Sign in, Get PRO.
- Left menu: collapsible groups (Resources, Base components), one line per component, active one shaded.
- Page: title with a FREE tag, two plain sentences, link chips (GitHub, React Aria, Figma), a Copy menu and previous/next arrows at the top right, then "Checkbox example" with a light/dark toggle, copy button, Preview/Code tabs and a roomy preview card.
- Right: "On this page" rail (Installation, examples, Base, With label, With label and hint, Disabled, Sizes, API reference). A plain line, no bend.
- Page order: example first, then Installation with CLI or Manual.

## F8. React Native Reusables Checkbox page (Dec 3, 10:58 PM ET)

- Status: `collected` (observations, not requests).
- Dark theme with a light/dark toggle in the top bar, plus search with a keyboard shortcut and a collapse-menu button.
- Left menu: Getting started (Introduction, Installation, Customization, CLI, Figma, Changelog), Blocks (Authentication), then Components, one line per component, active one in a dark pill.
- Page: title with prev/next arrows, one plain sentence, Docs and API Reference chips, Preview/Code tabs with a Platform picker (Web), a roomy preview showing the states stacked (checked, with hint, disabled, in a bordered card), then Installation and Usage.
- Right: a short "On this page" rail (Preview, Installation, Usage) and a small promo card ("Want to work with us?").

## Dec 3, 11:07 PM ET batch (Chase, with two Reusables Accordion screenshots, light and dark)

Direction he stated: "start by aligning with React Native Reusables first and adding some flavor later." Recorded as direction, not a go: he asked for research first, so no build until he says go.

- F9. Start with the left menu and the one long page per component, using the standard headings. Reusables pages run Preview, Installation, Usage, and sometimes API Reference. Research asked for; the rendered Reusables pages could not be fetched without a browser (they load client-side), so the heading list above comes only from his screenshots.
- F10. Inside the preview box, components fill the width with padding on all sides (edge to edge in the box). Ours: stories render in Storybook's own canvas with its own padding. Not yet compared.
- F11. "Show code" does nothing on some components and works on others. Ours: Storybook's Show code depends on each story's source being captured; not yet checked which stories fail.
- F12. No separate Light and Dark sections. One site-wide light/dark switch. Ours: Light, Dark and Easy view are separate stories per component today.
- F13. The whole site black and white, not the paper look (ours is white page, ink text, emerald accent). Themes can come later.
- F14. Worry that every library shows Web and Native with a QR code to try it on a phone, and that ours lacks it ("am I going to look stupid"). The Reusables screenshots do show a Platform: Web picker; what Native shows there is not verified. Ours: web Storybook plus an on-device Storybook (docs/ON-DEVICE-STORYBOOK.md), no Platform picker or QR on the site.

## F15. Reusables is the model; the others are selling something (Dec 3, 11:09 PM ET)

- Chase's read: maybe Reusables built a solid layout and the others followed. Untitled UI and Tamagui are selling something (Pro plan, services), Reusables is the plain open-source reference. Untested guess about who copied whom; what is true is that his screenshots show the same layout on all three. Reason to align with Reusables first and leave out the sales parts (Get PRO, "Build your app" bar, promo card).

## F16. Overlays preview from one trigger button (Dec 3, 11:31 PM ET)

- Status: `collected`. Reference: Reusables Alert Dialog, Dialog and Context Menu pages.
- What the reference does: the preview box holds one centred trigger ("Show Alert Dialog", "Open Dialog", "Right click here"); opening it dims the whole page and shows the real dialog or menu over it, with realistic content (Edit profile form, browser-style menu with shortcuts, sub-menu, radio items).
- Chase's verdict (11:31 PM): the way we show users how a component works is flawed; these are his examples of the right way. One live, working example per component that you trigger yourself, not a stack of static variants or several demo buttons.
- How ours compares: we show variants side by side and separate Light/Dark stories, and some demos (Toast, B2) use several trigger buttons.

## Bugs Chase found (Dec 3, 11:31 PM ET)

Logged only; fixing them is a build and waits for Chase's go. He wondered whether they are Storybook limits; not yet diagnosed.

- B1. VerifyCode block: the resend countdown moves all the text around it as the number changes. Expected: the layout holds still (likely needs fixed-width digits or a reserved width).
- B2. Toast (and maybe similar components): whichever trigger button you click first ("Show a message", "Show an action" and so on) stays stuck; the others then don't work. Cause unknown (component state or the story).
