# Combobox

## What it is for
A field you type into to narrow a list of options, then pick one. The value is always one of the options; free text is never accepted. Use it when the list is long enough that scrolling is slow. `Select` (with `searchable`) opens a list first; Combobox lets you type in the field itself. shadcn and gluestack both call it `Combobox`.

```tsx
import { Combobox } from '@holroyd/building-blocks/native';

<Combobox label="Colour" value={colour} options={options} onChange={setColour} />
```

## Props
- `label`: the visible label and the field's accessible name.
- `value`: the chosen option's value. A value that matches no option shows an empty field.
- `options`: `{ value, label, detail?, disabled? }[]`.
- `onChange`: called with the value when a different option is picked. Picking the chosen one again does nothing.
- `placeholder`, `error`, `testID` (default `combobox`).
- `emptyText` (default "No results"), `resultsLabel` (default "1 result" or `n results`), `closeLabel` (default "Close"), `searchLabel`: the words, so you can translate them.
- `COMBOBOX_MAX_ROWS` (100) is the most rows drawn; the count still says the total.

Typing matches the label, ignoring case and spaces around the text, as plain letters (not a pattern). An empty query shows every option.

## Do and don't
**Do**
- Keep labels distinct from their start so typing narrows quickly.
- Use `detail` for a second line of help.

**Don't**
- Don't use it for fewer than about seven options; use `Select` or `ButtonGroup`.
- Don't expect custom values; that is not supported.

## Accessibility
On the web and in windows 768 wide or more, the list opens under the field while focus stays in the input: ArrowDown and ArrowUp move the active row (skipping disabled), Enter picks, Escape closes, a second Escape restores the chosen label. Typing or ArrowDown opens the list; focusing alone does not. On phones, pressing the field opens a bottom sheet with a search input, the rows and a visible Close button. The field is a combobox with an expanded state; rows are options with selected and disabled state. A polite live region says the count ("3 results", "No results") and only changes when the count changes. On iPhone, where VoiceOver ignores live regions, the same words are also announced once per change of count. Rows are at least 44 pt tall. An `error` shows under the field as an alert and marks the field invalid.

Standards:
- WCAG 2.2: 2.1.1 Keyboard; 2.5.8 Target Size (Minimum); 3.3.1 Error Identification; 3.3.2 Labels or Instructions; 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Combo boxes
- Material 3: Menus

Stories: `src/native/stories/Combobox.stories.tsx` (Light, Dark).
