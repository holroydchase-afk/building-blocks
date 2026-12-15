# Field

## What it is for
A text field with its label above it. The label is always visible and is the field's accessible name; an error shows as words below.

```tsx
import { Field } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): visible label and accessible name.
- `error`: error words, shown below, announced to screen readers, and the input is marked invalid. The error words are also the input's `accessibilityHint`, `aria-invalid` is true, and on the web `aria-describedby` points at the alert's id; an empty error gives none of that.
- `disabled`: cannot be edited (`editable` false), reads as disabled to screen readers, takes the disabled fill (`extras.disabledFill`) and muted ink; no opacity on its words. Textarea and PasswordField inherit it.
- `underline`: no fill; one 1 pt rule under the words, for writing on the surface the field sits on. The rule is drawn in the quiet line colour (`c.line`). On the web, focus and error thicken only that rule.
- `strongLine` (with `underline`): draws the rule in the stronger edge colour (`c.tabLine`, 3:1 against the page and surface in every theme and mode), for a field on a card where the quiet line is too faint. Does nothing without `underline`, and is never passed on to the text input.
- `edge`: the filled box (iPhone and web) also draws a 1 pt outline in `c.tabLine` (3:1 against the page in every theme and mode), for a form where the fill alone is too faint. Focus and error edges still replace it. Android already outlines its field.
- Every `TextInput` prop (`value`, `onChangeText`, `placeholder`, `keyboardType`, ...).

## Do and don't
**Do**
- Say what went wrong and how to fix it in `error`.
- Use `keyboardType`, `autoComplete` and `textContentType` to match the data.

**Don't**
- Don't use a placeholder instead of a label.
- Don't signal an error by color alone; the `error` words are required.

## Accessibility
The input is named by its label. The error sits in an alert live region, so it is announced when it appears, and the input reports `aria-invalid`. The field is at least 56 pt tall. On the web it draws a 2 pt focus edge (`useWebFocusRing`) and turns the browser's square outline off (`noWebOutline`); both are exported for a product's own rounded input. While it is focused, `useTyping()` is true so a tab bar can step aside.

`autoComplete` and `textContentType` pass through to the input, so its purpose can be named.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 1.3.5 Identify Input Purpose; 2.4.7 Focus Visible; 3.3.1 Error Identification; 3.3.2 Labels or Instructions; 4.1.2 Name, Role, Value
- Apple HIG: Text fields
- Material 3: Text fields

Stories: `src/native/stories/Field.stories.tsx` (Light, Dark, EasyView).
