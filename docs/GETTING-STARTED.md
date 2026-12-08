# Getting started with Building Blocks

Building Blocks (`@holroyd/building-blocks`) is the studio's shared base for React Native apps: accessible components, a theme, device pieces, and the heavier parts a real app needs (media cleaning, uploads, encrypted media, an encrypted messenger, a "who can see what" core). One package, many subpath layers. Take only the layers you need.

Licence: **MIT**, copyright Chase Holroyd (`LICENSE`). Everything in the repo is MIT, including code that came from Hearth.

## 1. Install

Building Blocks is not on npm. It installs from GitHub. Use a tag once one exists, a commit before that.

```
npm install github:holroydchase-afk/building-blocks#v0.2.0
```

`v0.2.0` adds 30 components (see docs/RELEASE-0.2.0.md); `v0.1.0` was the first release. Pin a tag (`#v0.2.0`) or a full commit (`#<full sha>`), as Hearth does. Do not track the moving `main` in a real app.

Needs Node 22.18 or newer, Expo SDK 58, React Native 0.88, React 19.3. The package ships TypeScript source (no build step), so your bundler and jest must transform it: in jest add `@holroyd/building-blocks` to `transformIgnorePatterns`' allow-list (see `create-app/template/jest.config.cjs`).

**Peers.** Each layer needs only the Expo modules it touches, and they are declared as peer dependencies: `@react-native-async-storage/async-storage`, `expo-secure-store`, `expo-haptics`, `expo-file-system`, `expo-crypto` (platform and crypto), `expo-constants` and `expo-notifications` (push), `expo-image-manipulator`, `expo-image-picker`, `expo-media-library`, `expo-video` (`/media/expo`). Install the ones your layers use, at the SDK 58 versions in `package.json`.

`@react-native-async-storage/async-storage` and `expo-secure-store` are optional peers, so an app that imports only `/native`, `/blocks`, `/chat` or `/easy-view` installs without them (and without `--legacy-peer-deps`). `expo-crypto`, `expo-file-system` and `expo-haptics` stay required, because `/platform` imports them at load time. Install both packages if you call `asyncStorageKV`, `secureSessionStorage` or `secureStoreKeys` on a phone (`secureSessionStorage` needs both). They load on the first call, not on import: without them `/platform` still imports, and the first call throws "Install <package> to use <API>". Metro caveat: Metro resolves `require` strings at bundle time, so the kit keeps them inside try/catch, which Metro treats as an optional dependency; a bundler that rejects an unresolvable `require` even there needs the packages installed to bundle at all (not checked on a device build yet). Which subpath needs which packages is in `docs/design/PEER-MAP.json` (generated from the source; `node scripts/gen-peer-map.mjs --check` fails when it is stale):

| Subpath | Packages it imports at load time |
|---|---|
| `/native`, `/blocks`, `/chat` | `react`, `react-native`, `react-native-safe-area-context`, `expo-symbols` |
| `/easy-view`, `/visibility`, `/media/testing` | none |
| `/platform`, `/crypto`, `/media-cache`, `/upload` | `react`, `react-native`, `expo-crypto`, `expo-file-system`, `expo-haptics`, `@noble/ciphers` |
| `/app-kit` | the `/platform` set plus `react-native-safe-area-context`, `expo-symbols` |
| `/messenger` | the `/app-kit` set plus `ts-mls`, `@noble/curves`, `@noble/hashes` |
| `/media` | `jpeg-js` |
| `/media/expo` | `react-native`, `expo-image-manipulator`, `expo-image-picker`, `expo-media-library`, `expo-video` |

Always import from a layer entry (`@holroyd/building-blocks/native`), never from `src/...`.

## 2. Pick your blocks

| Import | What it gives you | Docs |
|---|---|---|
| `/native` | Tokens (pure data), ten themes (Paper plus nine fruits, light and dark), `ThemeProvider`, Easy view, and accessible components: `Txt`, `Button`, `IconButton`, `Field`, `Choice`, `MenuRow`, `MenuLine`, `Card`, `GroupedSection`, `Screen`, `ScreenHeader`, `Loading`, `Notice`, `AlertDialog`, `BottomSheet`, `BackButton`, `Chip`, `Badge`, `ListRow`, `SearchField`, `EmptyState`, `ErrorState`, `Row`, `Stack`, `AvatarTile`, `AddTile`, `AddCard`, `DateStamp`, `ImageTile`, `Mosaic`. Every control has a label, a visible word and a 48 pt target. | `docs/components/`, `docs/design/` |
| `/platform` | Key/value storage, encrypted session storage, haptics, bytes, base64, secure random, file folder, push, save to phone, upload byte store. Each has a phone version, a web twin and a test fake. Web-only entries: `/platform/secure-session.web`, `/platform/upload-store.web`. | `docs/platform/` |
| `/app-kit` | App plumbing: `format`, `ErrorBoundary`, nav context, error scrubbing, error report and problem log, `parseStored`, `withTimeout`, saved prefs and last-seen, runtime choice, and fake-backend pieces (`FakeStore`, `createFakeRunner`, rate limiter, short codes). | `docs/app-kit/` |
| `/media` (`/media/expo`, `/media/testing`) | The on-device photo and video pipeline: strips location and camera data, re-encodes, makes thumbnails, reads capture date. Expo adapters for the manipulator, poster and pickers. | `docs/media/` |
| `/crypto` | AES-256-GCM providers and the chunked media seal format. | `docs/crypto/` |
| `/media-cache` | View encrypted media: fetch, decrypt in memory, optional encrypted copy kept on the phone. | `docs/media-cache/` |
| `/upload` (`/upload/testing`) | A restart-safe upload queue: saved before every step, retries with backoff, never duplicates. In-memory server for tests. | `docs/upload/` |
| `/messenger` | End-to-end encrypted group messenger (MLS, RFC 9420) with relay, roster and store ports, a Supabase relay SQL template and a fake hub. Not externally audited. | `docs/messenger/README.md` |
| `/chat` | A chat screen for talking to an assistant: pure controller with streaming, stop, retry and caps; a `ChatAdapter` port (your model call lives behind your own server); a registry of validated components the assistant may show (ChoiceButtons, InfoCard, SimpleForm); accessible `ChatScreen`, `MessageList`, `Composer`; a fake adapter for tests. | `docs/chat/README.md` |
| `/visibility` | "Who can see what" for Supabase: SQL template (registry of kinds, `can_see`, narrowing hooks) plus a conformance kit. SQL you copy into migrations. | `docs/visibility/README.md` |

A minimal screen:

```tsx
import { ThemeProvider, Screen, Txt, Button } from '@holroyd/building-blocks/native';

export function App() {
  return (
    <ThemeProvider theme="paper" dark={false} easyView={false}>
      <Screen footer={<Button label="Save changes" text="Save" onPress={save} />}>
        <Txt variant="largeTitle" role="header">Settings</Txt>
      </Screen>
    </ThemeProvider>
  );
}
```

Fonts: the default is the system font. Bundle your own and pass `fonts={{ regular, medium?, semibold }}`. Nothing is fetched at runtime. Icons: pass `{ sf, md }` names, or wrap in `IconProvider` to render your own set.

Browse every component in the hosted Storybook, or run `npm run storybook` (web) or `npm run storybook:device` (Expo Go; see `docs/ON-DEVICE-STORYBOOK.md`).

## 3. Start a new app

With Node 22.18 or newer, run it straight from GitHub (no clone, no npm publish; pin a tag):

```
npx github:holroydchase-afk/building-blocks#v0.2.0 "My App" --out-dir my-app
```

The package has one bin, `building-blocks`, and a bare name means `create`, so `npx` finds it (`building-blocks create "My App"` is the same thing; an app named init, add or list needs the word `create`). (On v0.2.0 npm refuses the peer ranges, so prefix the command with `npm_config_legacy_peer_deps=true`; from the next tag on, the plain command works.) Or from a clone of this repo:

```
git clone https://github.com/holroydchase-afk/building-blocks.git
node building-blocks/cli/bin.mjs create "My App" --out-dir ../my-app
# pin the library, or use your local clone while developing:
#   --lib-dependency github:holroydchase-afk/building-blocks#v0.2.0
#   --lib-dependency file:../building-blocks
```

It refuses a non-empty `--out-dir`, never overwrites, and makes no network calls. The new app is Expo plus strict TypeScript, imports only `/native`, `/platform` and `/app-kit`, has an Easy-view first screen, one passing test, a `HANDOFF.md`, and CI (typecheck, lint and tests three times, gitleaks, CodeQL, `npm audit`, `expo-doctor`, Actions pinned to SHAs). Then `cd my-app && npm install && npx expo start` and scan the code in Expo Go. The app also has `npm run export:web` (a static web build into `dist/`; react-dom, react-native-web and @expo/metro-runtime are already in its dependencies, at the versions Expo SDK 58 bundles) and `npm run check:expo-go` (asks Expo whether the App Store's Expo Go still runs your SDK; needs the network, so CI does not run it). Spec: `docs/product/SPEC-CREATE-APP.md`.

**Status:** generation is tested (90 of 90). It has **not been proved on a phone** (CA-17); until that is recorded in `HANDOFF.md`, treat the first boot as a check, not a promise.

### Copy into an existing app

Already have an Expo app and want to own the source? Three steps, all run from your app's root (assuming this repo is cloned next to your app):

1. Copy the theme foundation:

   ```
   node ../building-blocks/cli/bin.mjs init
   ```

   Once the bin is on your path the commands read `building-blocks init`, `building-blocks add <component...>` and `building-blocks list`; from a tag that carries the bin, `npx github:holroydchase-afk/building-blocks#<tag> init`.
2. Copy the components you want, with what they need (`list` shows every name; `--dry-run` previews):

   ```
   node ../building-blocks/cli/bin.mjs add Button Field
   ```

3. Wrap your root file in the `ThemeProvider` that `init` prints, and run the one `npx expo install` line it prints (the CLI never runs it).

Names are not case-sensitive and slugs work, so `building-blocks add date-picker` is `building-blocks add DatePicker`.

For an agent, there is nothing to type. `building-blocks registry` prints the component manifest as JSON, and `building-blocks mcp` is a local MCP server with the tools `list_components`, `search_components`, `get_component` and `add_component`. `add_component` runs `init` itself when `building-blocks.json` is missing, says so, and then adds the component (inside the app only, never over a file you edited, never installing). Put this in your agent's MCP config, in the app's root (the same server starts with `node ../building-blocks/cli/bin.mjs mcp`; once the bin is on your path, use `building-blocks mcp`):

```json
{"mcpServers": {"building-blocks": {"command": "node", "args": ["../building-blocks/cli/bin.mjs", "mcp"]}}}
```

Files go in `src/building-blocks` (or `building-blocks` with no `src/`; `--dir` changes it) and keep their SPDX headers.

Limits:

- Copied files are strict TypeScript, so an app with looser settings may report errors in them.
- There is no `update`: re-add with `--overwrite` (an edited copy is otherwise kept).
- The copy-in commands are plain JavaScript; the Node 22.18 need above is for `create`, and they have only been run on Node 22.

To start a new app instead, use `building-blocks create <name>`; an app named `init`, `add`, `list`, `registry`, `mcp` or `create` needs that form.

## 4. Worked example: how Hearth uses it

Hearth (a private family photo app) is the source of truth for Building Blocks: generic code moves here, and Hearth imports it back. Hearth pins one commit of this repo in `app/package.json` and imports:

- `/native` everywhere: its theme, tokens and every screen's components, with Hearth's own font, icons (`HearthIcons`) and a thin `ErrorBoundary` wrapper passed in as options.
- `/platform`: storage, haptics, bytes, the sealed web session, push.
- `/app-kit`: greeting, email suggest, day picker, prefs and arrival log as thin wrappers that only choose Hearth's storage keys.
- `/media`, `/media/expo`, `/crypto`, `/media-cache`, `/upload`: cleaning photos on the device, per-item keys, and the upload queue.
- `/messenger`: Hearth's messenger is an adapter that maps its own database functions onto the `Relay` and `Roster` ports.
- `/visibility`: Hearth's migrations instantiate the SQL template, and its backend tests run this repo's conformance kit.

The pattern to copy: product words (names, storage-key prefixes, database names, reporters, copy) are **options you pass in**, never reasons to fork the library. If your app needs something generic that is missing, add it here.

## 5. Working on the library itself

`npm run typecheck`, `npm run lint`, `npm test` before every push. No product words, network calls or telemetry in `src/`. Accessibility is the contract (see `CLAUDE.md` hard rules). Handoff and open items: `HANDOFF.md`.

## 6. Publishing and local development

**The package is source-only.** `exports` point at `src` (TypeScript and SQL), and there is no `dist` build. Every consumer is an Expo or Metro app that compiles the source itself, and `building-blocks create` strips types on its own, so a build step would only add a second code path to keep in step. The `files` allowlist in `package.json` keeps tests, stories, fixtures, `.storybook`, `.rnstorybook`, scripts, CI files and the on-device catalog entry (`index.js`) out of the tarball. There is no root `main`; use the subpath imports.

**Using a sibling folder instead of a tag.** If you check this repo out next to your app and install it with a `file:` link, Metro needs two settings in your app's `metro.config.js`, or it will not see files outside your app folder or will load a second copy of React:

```js
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const lib = path.resolve(__dirname, '../building-blocks');
const config = getDefaultConfig(__dirname);

// 1. Let Metro watch the library folder.
config.watchFolders = [lib];
// 2. Resolve packages from your app first, so there is only one React and one React Native.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
// Alternative to 2: pin single copies with config.resolver.extraNodeModules = { react: path.resolve(__dirname, 'node_modules/react') };
// With a symlinked install, also set config.resolver.unstable_enableSymlinks = true.

module.exports = config;
```

**Hearth gate.** Before a release, check that Hearth still works against this checkout: `scripts/hearth-gate.sh` clones Hearth, installs its app, installs this repo into it (copied, with `--no-save`), then runs Hearth's own `typecheck` and `test`. `--dry-run` prints the five steps and changes nothing; `--hearth <url-or-path>`, `--ref` and `--work` pick the source, ref and folder. It needs network and a long install, and it never pushes or publishes anything.

**Publish steps (not done yet).** The package stays `"private": true` until Chase says go; nothing is published today. When he does: remove `private`, confirm the version in `package.json` matches the tag, run `npm pack --dry-run --json` and read the file list (the packaging test does the same), then `npm publish`. No build is needed.
