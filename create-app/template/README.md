# {{name}}

A new Expo and TypeScript app made with create-app. It uses `@holroyd/building-blocks` through its `/native`, `/platform` and `/app-kit` entries only.

## Run it on a phone

1. Install Expo Go on your phone from the App Store (iPhone) or Google Play (Android).
2. `npm install`
3. `npx expo start`
4. Scan the code with your phone's camera (iPhone) or inside Expo Go (Android).

The first screen has an Easy view button that switches the text size. Easy view starts off each time the app launches; it is not remembered.

## Web build and Expo Go check

`npm run export:web` writes a static web build into `dist/` (git-ignored). `npm run check:expo-go` asks Expo whether the App Store's Expo Go still runs this app's SDK; iPhone Expo Go opens only the newest SDK, so run it before telling anyone to scan the code. It needs the network, so CI does not run it.

## Checks

`npm run typecheck`, `npm run lint` (set `STUDIO_LINT_STRICT=1` to make every finding an error), `npm test` and `npm run format`. CI runs the first three 3 times in a row, then a secret scan, CodeQL, `npm audit --omit=dev --audit-level=high` and `npx expo-doctor`. CI installs with `npm ci`, so commit `package-lock.json` (create-app writes it; if it could not, run `npm install` once).

## The library option

The library comes from `github:holroydchase-afk/building-blocks` at the tag of the version that made this app (a pinned release, not the moving main branch). To use another, change the `@holroyd/building-blocks` line in `package.json` to a tag, a commit (`github:holroydchase-afk/building-blocks#<sha>`) or a path (`file:../building-blocks`). When generating, pass `--lib-dependency <spec>` (the `libDependency` option of createApp).
