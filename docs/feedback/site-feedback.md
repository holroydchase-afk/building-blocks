# Component site feedback

Running list of Chase's feedback on the Building Blocks site (the Storybook at chaseholroyd.com/building-blocks/). Collecting only: an entry here is **not a go to build**. Work starts only when Chase says go (scores and feedback are not a go).

Chase's current ratings (Dec 3): site about 5/10, components about 4/10.

How to read an entry: what he likes or dislikes, the reference, how ours compares today, and a status.

Statuses: `collected` (no go yet), `go` (Chase said build it), `done`.

## F1. Contents rail that follows the menu's shape and tracks the active section

- Date: Dec 3, 10:40 PM ET. Status: `collected`.
- Reference: Tamagui docs, "Contents" table of contents on the Adapt page.
- What he likes: a thin line runs down the left of the list, steps in and curves to follow the nested items, and a bright marker slides to the section you are reading (scroll spy). He called the experience beautiful.
- What the reference shows: short plain headings in a column; sub-items (API reference children) are indented with a smaller type size; the line bends in at each nesting level; the active heading is brighter and bold with the marker beside it.
- How ours compares: our docs pages have no on-page contents rail configured (nothing for it in `.storybook/`), so there is nothing to scroll along and no active-section marker. Not checked against the live site, only the repo's Storybook config.
- Note for later: it is likely custom on their docs site, not a Tamagui library component, so it would be our own small piece (SVG or CSS path plus an IntersectionObserver), not an install.
