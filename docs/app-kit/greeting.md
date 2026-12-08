# greeting

## What it is for
The time-of-day line for a large title: morning before 12:00, afternoon 12:00-16:59, evening from 17:00, then the name when there is one.

## Usage
```ts
import { greeting } from '@holroyd/building-blocks/app-kit';
greeting(new Date(), 'Ana'); // 'Good morning, Ana'
greeting(new Date(), null, { morning: 'Buenos días', afternoon: 'Buenas tardes', evening: 'Buenas noches' });
```

## Do and don't
**Do** pass `words` for other languages or tones; any part you leave out keeps the English. **Don't** build the greeting yourself from the hour: the boundaries are fixed here. A blank or missing name gives the greeting alone.
