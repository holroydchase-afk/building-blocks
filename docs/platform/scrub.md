# scrub

## What it is for
`scrubForLog(value)`: turns any value into a string that is safer to log. Cited control: OWASP MASVS-STORAGE-2 (no sensitive data in logs). It is a best-effort pattern filter: it reduces what a log can leak, it can miss data it does not recognise, and it does not replace not logging sensitive values.

## Usage
```ts
import { scrubForLog } from '@holroyd/building-blocks/platform';

const line = scrubForLog({ user: 'pat@example.org', token: 'abc', note: 'ref 1234567890' });
```

## What it removes
- Email addresses, including ones written with `%40` or a fullwidth at sign.
- Bearer tokens, `Authorization:` header values (Basic, Digest, Bearer), JWT-shaped tokens (two or three segments) and common provider keys (`sk-`, `ghp_`, AWS, Slack, Google).
- The value in `password=...`, `secret: ...`, `access_token=...`, `code=...` style pairs inside text, URLs and messages.
- Digit runs totalling 9 or more, including runs split by spaces, dashes, dots or brackets, and fullwidth digits. Runs of 8 or fewer digits stay (an 8-digit date is unchanged).
- In objects, the value of any key containing `password`, `passwd`, `token`, `secret`, `authorization`, `cookie`, `apikey`, `credential`, `session`, `refresh`, `jwt` or `private_key`, or having `pin`, `otp`, `code`, `ssn`, `lat`, `lng`, `gps` or `auth` as a word of the key (any case), at any depth and of any type.

Errors keep their name and a scrubbed message. It always returns a string, never throws, never mutates its input, runs in linear time and fails closed: a value it cannot read is replaced by a marker.

## Known limits
- Best effort only; it makes no promise that a log is clean. Secrets in shapes it does not know (other encodings, HTML entities, binary data such as a `Buffer`, free prose) pass through.
- It over-redacts: any run of 9 or more digits is hidden, so ids, timestamps such as `Date.now()` values and joined lists of numbers lose their digits.
- Output size is not capped.

## Do and don't
**Do**
- Scrub before anything reaches a log, report or error message.

**Don't**
- Don't treat the output as proof nothing sensitive remains.
