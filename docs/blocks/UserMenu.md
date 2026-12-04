# UserMenu

## What it is for
An avatar button that opens a menu with who is signed in, the app's own items and a last "Sign out"; it owns no session and only calls back.

```tsx
import { UserMenu } from '@holroyd/building-blocks/blocks';
<UserMenu name="Ada" email="ada@example.com" items={[{ label: 'Profile', onPress: openProfile }]} onSignOut={signOut} />
```

## Props
- `name`, `email` (required): shown as text in a header that is not a button. With an empty name the Avatar shows the email's first letter and the header shows only the email; with both empty there is no header.
- `items`: `MenuItem`s (`label`, `onPress`, `disabled`, `icon`), shown in order. A disabled item calls nothing.
- `onSignOut` (required): the last item, "Sign out", drawn in the danger colour and named by its words.
- `labels`: `trigger(name)` (default "Account menu, {name}"), `triggerHint` ("Opens a menu"), `signOut`, `close`.
- `defaultOpen`: start open (a story or test).
- `testID`.

## Accessibility
The trigger is a button named "Account menu, Ada" with the hint "Opens a menu" and a target of at least `theme.minTarget`. On a phone the menu is a bottom sheet with a visible Close; on the web and on tablets it is an anchored panel. Escape (web) and Android's back button close it, and focus goes back to the trigger. A long email wraps in the header; it is never cut to one line.

Stories: `src/blocks/stories/UserMenu.stories.tsx` (Light, Dark, long email).
