# scrub

## What it is for
`scrubForLog(value)`: turns any value into a string that is safer to log. Cited control: OWASP MASVS-STORAGE-2 (no sensitive data in logs). It is a best-effort pattern filter: it reduces what a log can leak, it can miss data it does not recognise, and it does not replace not logging sensitive values.

## Usage
```ts
import { scrubForLog } from '@holroyd/building-blocks/platform';

const line = scrubForLog({ user: 'pat@example.org', token: 'abc', note: 'ref 1234567890' });
```

## What it removes
- Email addresses, including ones written with `%40`, a fullwidth or small at sign, or other compatibility forms.
- Bearer tokens, `Authorization:` header values (Basic, Digest, Bearer), JWT-shaped tokens (two or three segments) and common provider keys (`sk-`, `ghp_`, AWS, Slack, Google).
- The value in `password=...`, `secret: ...`, `access_token=...`, `code=...` style pairs inside text, URLs and messages, also when the quote around the value is never closed and when the key word is written in fullwidth letters.
- Digit runs totalling 9 or more, in any script's decimal digits (ASCII, fullwidth, Arabic-Indic, Devanagari and the rest), including runs split by spaces, dashes (also en and em dashes, typographic hyphens and the minus sign), dots or brackets. Runs of 8 or fewer digits stay (an 8-digit date is unchanged).
- In objects, Maps and Errors, the value of any key containing `password`, `passwd`, `token`, `secret`, `authorization`, `cookie`, `apikey`, `credential`, `session`, `refresh`, `jwt` or `private_key`, or having `pin`, `otp`, `code`, `ssn`, `lat`, `lng`, `gps` or `auth` as a word of the key (any case), at any depth and of any type.

## What it promises
These hold for every input, and seeded generated-input tests (`src/platform/__tests__/scrubFuzz.test.ts`, a fixed-seed generator with no extra dependency) check them on thousands of cases:
- It always returns a string, never throws and never mutates its input.
- A value under a sensitive key name is never printed, whatever its type (string, number, object, array, Map, Set, Error, boxed string, symbol) and at any depth. Key names are compared in a plain form, so these still count as sensitive: other cases and separators (`x-api-key`, `USER_PIN`), fullwidth, bold or circled letters, accents and invisible characters inside the name, Cyrillic and Greek look-alike letters (a Cyrillic `р` in `password`), and digit-for-letter swaps (`p4ssw0rd`).
- A secret shape from the list above is removed wherever it sits: a string value, an object key, a Map key, a Set member, an array item, an Error message or cause, a boxed string, a symbol's description, a getter's result, or under keys such as `__proto__` and `constructor`.
- Circular and shared references end: a value that points back at itself prints `"[circular]"`, nesting past 12 levels prints `"[depth]"`.
- Time is bounded by a value budget: about 10,000 values (objects, array items, entries and primitives) are visited, then the rest of each container is cut with `"[truncated]"`. So a sparse array 4 billion long, a densely shared graph or a million-item list finishes quickly. Every text pattern runs in linear time in the length of the text.
- Binary data (typed arrays such as `Uint8Array` and `Buffer`, `DataView`, `ArrayBuffer`) is summarised as `"[binary N bytes]"`, never listed byte by byte.
- A part that throws while being read (a revoked or hostile proxy, a throwing getter or iterator) is replaced by `"[unreadable]"` and costs only its own place; the rest of the value is still printed.
- Boxed primitives (`new String(...)`) print as their value, never as one key per character, whatever their `Symbol.toStringTag` says; an ordinary object is never taken for a boxed value or a buffer because of its tag.

## What it does not promise
- That a log is clean. It is a pattern filter: secrets in shapes it does not know pass through, such as free prose ("my code is swordfish"), other encodings (base64 or hex of a secret, HTML entities, percent-encoding other than `%40`), a secret split across several values (an array of single characters), key names in other languages, look-alike letters inside free text (only key names get the look-alike reading), and invisible characters inside a free-text pair (`pass`, a zero-width space, then `word=...`).
- That non-sensitive text is kept exactly. Text is folded to its compatibility form (NFKC) before matching, so fullwidth letters, ligatures and circled digits come out in their plain form.
- That nothing harmless is hidden. It over-redacts: any run of 9 or more digits is hidden, so ids, timestamps such as `Date.now()` values and joined lists of numbers lose their digits, and keys such as `statusCode` lose their values. The look-alike and digit-swap reading of key names can hide a few more harmless keys.
- That the whole value is printed. Past the value budget or 12 levels deep the rest is cut, and only own enumerable string keys are read (symbol keys, inherited and non-enumerable properties, class private fields and `toJSON` are ignored).
- A cap on output size: the budget counts values, not characters, so very long strings come out at full length, and the time for them grows with their length.

## Do and don't
**Do**
- Scrub before anything reaches a log, report or error message.

**Don't**
- Don't treat the output as proof nothing sensitive remains.
