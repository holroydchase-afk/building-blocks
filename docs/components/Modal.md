# Modal

## What it is for
The general container for a focused task: a titled card centred over a dimmed screen, or the whole screen (`size="full"`), with a scrolling body and optional footer actions. It is built on the core Modal. `AlertDialog` (a yes/no decision) and `BottomSheet` (a short list of choices on a phone) stay as they are. gluestack calls it Modal.

```tsx
import { Modal } from '@holroyd/building-blocks/native';
```

## Props
- `visible` (required) and `onClose` (required).
- `title` (required): the dialog's heading and its accessible name.
- `closeLabel`: the Close button's words and name (default "Close").
- `children`: the body; it scrolls.
- `footer`: actions pinned under the body.
- `size`: `md` (default, centred, at most 560 wide and 88% tall) or `full`.
- `dismissOnBackdrop`: a tap on the dimmed area closes it (default true).
- `testID`: on the dialog; the dimmed area is `<testID>-backdrop`.

## Do and don't
**Do**
- Name the dialog by its task ("Edit details").
- Put the main action in `footer` so it stays reachable.

**Don't**
- Don't rely on the backdrop tap, Escape or the back action; the Close button is always there.
- Don't stack modals.
- Don't turn `dismissOnBackdrop` on for a form with unsent typing.

## Accessibility
A `dialog` marked modal, named by `title`, with the title as a heading. A visible Close button (word and name, at least `theme.minTarget`) is always in the header, and the dimmed area is hidden from screen readers so there is one Close. The phone's back action and Escape on the web close it. Focus moves in on open and goes back to the opener on close; on the web it is trapped inside and the page behind stops scrolling. The body scrolls at any text size while the footer stays in view. It opens and closes with a fade, also when Reduce Motion is on. The dimmer behind it is one colour in every theme (45 percent black, light and dark), and on the web the dialog draws no browser focus outline of its own. The title and body read at 4.5:1 on the modal surface in every theme and mode (dark mode uses the raised overlay surface).

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 1.4.3 Contrast (Minimum); 2.1.2 No Keyboard Trap; 2.4.3 Focus Order; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Modality
- Material 3: Dialogs

Stories: `src/native/stories/Modal.stories.tsx` (Light, Dark).
