# {{APP_NAME}}

Read `HANDOFF.md` first: it holds the current state, the exact next step and any blockers. Update it in every commit or pull request that makes progress.

The studio's working rules (the team, test-first, pull requests, token hygiene) live in the studio-agents repository, in `docs/studio-standard.md`. Follow them from there; this file does not copy them.

## Stack and commands

Expo (SDK 58) with React Native, strict TypeScript, strict ESLint, Prettier and `jest-expo`.

```
npm install
npm run typecheck
npm run lint
npm run format
npm test
```

## Rules

- Import building blocks only from `@holroyd/building-blocks/native`, `/platform` or `/app-kit`. Never a deeper path and never a copy of its source.
- Read the environment only in `src/env.ts`.
- No secrets, tokens or personal data in the repository.
- Write a failing test first, then the fix. Run `npm run typecheck`, `npm run lint`, `npm run format` and `npm test` before every push.
