# create-app

One command copies a standard-stack Expo app into an empty folder. Spec: `docs/product/SPEC-CREATE-APP.md`.

```
node create-app/index.mjs ../my-app --name "My App" [--slug my-app] [--bundle-id com.example.myapp] [--supabase] [--building-blocks-url <url>]
cd ../my-app && npm install && npm test
```

- The target must be missing or an empty folder. A folder with any file in it, a file, or a symbolic link is refused and nothing is written.
- Every input is checked first: `name` (not empty), `slug` (`^[a-z][a-z0-9-]*$`, default from the name), `bundleId` (reverse-DNS, default `com.example.<slug without dashes>`) and `buildingBlocksUrl`. An error names the field.
- A flag value that starts with `--` (for example `--name --supabase`) is an error: `Missing value for --name.`
- `createApp(opts)` is exported for tests and pipelines and returns the written paths, relative and `/`-separated.

## What you get

Expo with strict TypeScript (`noUncheckedIndexedAccess`), ESLint with every rule an error plus Prettier, `jest-expo`, one sample screen, a typed `src/env.ts` (the only reader of `process.env`), and `.github/workflows/ci.yml`: typecheck, lint, format, tests three times, `expo-doctor`, `npm audit`, gitleaks and CodeQL, every action pinned to a commit SHA. Plus `README.md`, `HANDOFF.md` and `CLAUDE.md`.

`--supabase` adds `src/supabase.ts` (a client built from the typed env), two optional env keys, `@supabase/supabase-js` and `supabase/tests/rls/README.md`. No key or project reference is ever written.

## The building-blocks dependency

While the package is private it is a git dependency pinned to a commit: `git+https://<host>/<owner>/building-blocks.git#<40-hex sha>`. The default is the placeholder `REPLACE_WITH_COMMIT_SHA` on an `example-org` owner; **First run:** the owner (`example-org`) and the commit SHA must be replaced, with `--building-blocks-url` or by editing `package.json`, before `npm install` or CI can work; a private repository also needs git credentials in CI. Then run `npm install`, commit the generated `package-lock.json`, and switch `ci.yml` from `npm install` to `npm ci` with `cache: npm` (it ships without them because no lockfile exists yet). A branch, tag, short sha, semver range, `file:` path or `ssh` URL is rejected.

## Keeping the template current

`create-app/template/` and `create-app/template-supabase/` are the files copied (`_gitignore` becomes `.gitignore`; placeholders `__APP_NAME__`, `__APP_SLUG__`, `__BUNDLE_ID__` and `__BUILDING_BLOCKS_URL__`, and `{{APP_NAME}}` and `{{APP_SLUG}}` in Markdown, which Prettier would otherwise rewrite). A test compares the Expo, React Native, React and TypeScript pins with this repo's `package.json`, so bump both together. Template files must stay Prettier-clean (`npx prettier --config create-app/template/.prettierrc --check create-app/template create-app/template-supabase`).
