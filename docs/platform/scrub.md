# scrub

## What it is for
`scrubForLog(value)`: turns any value into a string that is safer to log. Cited control: OWASP MASVS-STORAGE-2 (no sensitive data in logs). It reduces what a log can leak; it is a pattern filter and can miss data it does not recognise, so it does not replace not logging sensitive values.

## Usage
```ts
import { scrubForLog } from '@holroyd/building-blocks/platform';

const line = scrubForLog({ user: 'pat@example.org', token: 'abc', note: 'ref 1234567890' });
```

## What it removes
- Email addresses, bearer tokens and JWT-shaped tokens.
- Digit runs of 9 or more (runs of 8 or fewer stay).
- In objects, the value of any key whose name contains `password`, `token`, `secret`, `authorization` or `cookie` (any case), at any depth and of any type.

Errors keep their name and a scrubbed message. It always returns a string, never throws, never mutates its input, and fails closed: a value it cannot read is replaced by a marker.

## Do and don't
**Do**
- Scrub before anything reaches a log, report or error message.

**Don't**
- Don't treat the output as proof nothing sensitive remains.
