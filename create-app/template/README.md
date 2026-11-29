# {{name}}

A new Expo and TypeScript app made with create-app. It uses `@holroyd/building-blocks` through its `/native`, `/platform` and `/app-kit` entries only.

## Run it on a phone

1. Install Expo Go on your phone from the App Store (iPhone) or Google Play (Android).
2. `npm install`
3. `npx expo start`
4. Scan the code with your phone's camera (iPhone) or inside Expo Go (Android).

The first screen has an Easy view button that switches the text size. Easy view starts off each time the app launches; it is not remembered.

## Checks

`npm run typecheck`, `npm run lint` (set `STUDIO_LINT_STRICT=1` to make every finding an error), `npm test` and `npm run format`. CI runs the first three 3 times in a row, then a secret scan, CodeQL, `npm audit --omit=dev --audit-level=high` and `npx expo-doctor`. Once you commit a `package-lock.json`, switch `npm install` to `npm ci` in `.github/workflows`.

## The library option

The library comes from `github:holroydchase-afk/building-blocks` (the moving main branch). To pin it, change the `@holroyd/building-blocks` line in `package.json` to a tag, a commit (`github:holroydchase-afk/building-blocks#<sha>`) or a path (`file:../building-blocks`). When generating, pass `--lib-dependency <spec>` (the `libDependency` option of createApp).
