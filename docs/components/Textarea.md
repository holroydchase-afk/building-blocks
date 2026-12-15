# Textarea

## What it is for
A multi-line text box: a `Field` with a few lines showing, a box that grows with what is typed up to a limit, and an optional "n of max" counter. gluestack calls it `Textarea`.

```tsx
import { Textarea } from '@holroyd/building-blocks/native';
```

## Props
Every `Field` prop (label, error, value, onChangeText, any `TextInput` prop), plus:
- `rows`: lines showing when empty (default 3, minimum 1). The height follows the line height of the body text and the phone's text size.
- `maxRows`: lines the box grows to before it scrolls (default 8; never less than `rows`).
- `maxLength`: characters allowed. Shows "n of max" under the box and warns a screen reader.
- `showCount`: set false to hide the "n of max" text (default true).
- `disabled`: as on Field (not editable, disabled fill, muted ink).
- `nearLimitText`, `limitText`: the words said at 90 percent and at the limit (defaults "Almost at the limit" and "Limit reached").

## Do and don't
**Do**
- Give it a visible `label`; it is also the accessible name.
- Say the limit in the count text when `maxLength` is set.

**Don't**
- Don't use it for one-line values; use `Field`.
- Don't add your own colors; the box looks exactly like `Field`.

## Accessibility
Label, error alert and invalid state come from `Field`. The "n of max" text is plain text, so it is not read on every keystroke. A separate polite live region stays empty until the text reaches 90 percent of the limit, then says `nearLimitText` once; at the limit it says `limitText` (on iPhone, where VoiceOver ignores live regions, the words are announced directly). The box grows with the phone's text size.

Standards:
- WCAG 2.2: 1.4.4 Resize Text; 3.3.1 Error Identification; 3.3.2 Labels or Instructions; 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Text fields
- Material 3: Text fields

Stories: `src/native/stories/Textarea.stories.tsx` (Light, Dark).
