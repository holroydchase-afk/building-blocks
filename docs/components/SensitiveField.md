# SensitiveField

## What it is for
A `Field` that turns off autocorrect and spellcheck and draws a visible edge. Pick a `kind`: `password`, `code` or `private`. Keyboard-cache protection is promised only for kind `password`, because that kind is masked and phones keep masked fields out of the keyboard's learning. For `code` and `private` the keyboard may still learn (some Android keyboards personalise whatever is typed). Use `password` for anything that must not be cached. It supports the keyboard-cache goal of OWASP MASVS-STORAGE-2 and MASVS-PRIVACY-1; it is a declaration of intent, not a compliance claim.

```tsx
import { SensitiveField } from '@holroyd/building-blocks/native';
```

## Props
Every `Field` prop (label, error, value, onChangeText, any `TextInput` prop), plus:
- `kind`: `password` (masked, password autofill hints), `code` (one-time-code autofill hints, not masked) or `private` (not a credential: autofill off, not masked).

`autoCorrect` and `spellCheck` are always off; a caller cannot turn them back on. For `password` and `code` a caller cannot turn autofill off either (`autoComplete`, `textContentType` and `importantForAutofill` values that switch it off, in any spelling such as `"OFF"` or `" no "`, and blank, `null` or other non-text values such as `false`, are replaced by the defaults). An unknown `kind` at run time falls to the masked `password` behaviour. For a sign-up form pass `autoComplete="new-password"` and `textContentType="newPassword"` with `kind="password"`. The box has a 1 pt edge by default (`edge`, as in `Field`); pass `edge={false}` to remove it.

## What it promises
Seeded generated-props tests (`src/native/__tests__/sensitiveFieldFuzz.test.tsx`) check these for every kind, on iPhone, Android and the web, against mixed caller props:
- Autocorrect and spellcheck are never on, in the props and in the attributes react-native-web writes on the web (`autocorrect="off"`, `spellcheck="false"`).
- Kind `private` never leaves autofill on: `autoComplete` is `off`, `importantForAutofill` is `no` and `textContentType` is `none`, whatever the caller passes.
- Kinds `password` and `code` keep autofill on, so password managers and one-time-code fill keep working; `password` and any unknown kind stay masked.

## What it does not promise
- That the keyboard learns nothing for `code` and `private`: they are not masked, and some keyboards learn what is typed anyway.
- That the operating system or a keyboard honours the hints: they are requests to the platform, and third-party keyboards may ignore them.
- Anything about values you pass through other props (see Your responsibility below).

## Do and don't
**Do**
- Give it a visible `label`; it is also the accessible name.
- Say what is wrong in `error` (words, not only the red edge).
- Keep password-manager and one-time-code autofill on for `password` and `code`.

**Don't**
- Don't log or echo the value; pass anything you log through `scrubForLog` (best effort only).
- Don't use `private` for a password: it turns autofill off.
- Don't put the value in props you pass through.

## Your responsibility
SensitiveField itself never logs or echoes the value. Anything you pass through the rest props is the caller's responsibility: for example `accessibilityValue`, `placeholder`, `accessibilityLabel` and your own `onChangeText` handler can all carry the value if you put it there.

## Accessibility
Same as `Field`: label, error alert, invalid state, text that scales. The input is at least 56 pt tall at standard size (the 44 pt minimum target plus 12 pt of padding) and 60 pt tall in Easy view (48 pt plus 12 pt); text is 17 or more in Easy view. Password-manager and one-time-code autofill stay on for `password` and `code`. The default hints are web tokens on the web: `password` gets `current-password` there (`password` on iPhone and Android), `code` gets `one-time-code` everywhere, and `private` gets `off`.

Standards:
- WCAG 2.2: 2.5.8 Target Size (Minimum); 3.3.1 Error Identification; 3.3.2 Labels or Instructions; 3.3.8 Accessible Authentication (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Text fields
- Material 3: Text fields

## Privacy label
- Data types: text input and credentials (kinds `password` and `code` take secrets).
- Stays on device: yes (the component makes no network call).
- Retained: none.

Stories: `src/native/stories/SensitiveField.stories.tsx` (Light, Dark).
