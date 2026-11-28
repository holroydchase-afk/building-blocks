# emailSuggest

## What it is for
A gentle "did you mean" for mistyped email domains. It only suggests; it never changes what someone typed.

## Usage
```ts
import { suggestEmail } from '@holroyd/building-blocks/app-kit';
suggestEmail(typedAddress); // a corrected address when the provider looks mistyped, else null
suggestEmail(typedAddress, ['your-provider.com']); // your own domain list
```

## Do and don't
**Do** show the suggestion as a tappable offer and pass your own domain list when your users have different providers. **Don't** replace the typed address without asking. Known domains, domains under 4 characters, no `@` and anything more than 2 edits away give null; a swapped pair of letters counts as one edit.
