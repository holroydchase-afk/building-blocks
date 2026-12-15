# PullToRefresh

## What it is for
Wraps one scroll (ScrollView, FlatList, SectionList) so pulling down refreshes it, and adds a visible Refresh button for people who cannot pull (web, switch access, screen readers). gluestack leaves this to `RefreshControl`; this adds the button, the busy state and the announcement.

```tsx
import { PullToRefresh } from '@holroyd/building-blocks/native';
```

## Props
- `onRefresh` (required): `() => Promise<void>`. Busy lasts until it settles; a rejection ends busy and is not rethrown, so show your own error.
- `refreshing`: overrides the built-in busy state for a refresh your screen runs itself.
- `children` (required): one scroll element. It receives a core `RefreshControl`.
- `refreshLabel`: the button's words and name. Default "Refresh".
- `testID`: the button is `<testID>-refresh`, the status line `<testID>-status`.

## Do and don't
**Do**
- Give it a parent with a height; the scroll fills the rest.

**Don't**
- Don't pass your own `refreshControl` to the child; it is replaced.

## Accessibility
The Refresh button is a labelled button (at least 44 pt). While busy it shows "Refreshing" in a polite live region, which is also announced where the platform does not read live regions (not Android). The button and the pull share one handler and never run a second refresh while one is busy.

Standards:
- WCAG 2.2: 2.5.1 Pointer Gestures; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Loading
- Material 3: Loading indicator

Stories: `src/native/stories/PullToRefresh.stories.tsx` (Light, Dark).
