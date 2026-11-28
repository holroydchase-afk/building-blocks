# qa-tdd kit gaps batch 1: red notes (2026-11-28)

Start commit a5003be95a2f25bc57bf4fb6e68ee83532441335. Criteria CL-43..CL-46 added to SPEC-NATIVE-LAYER.md.

- `src/native/__tests__/kitGaps1.test.tsx`: 87 tests, red with "Element type is invalid ... undefined" (components not built) plus source and docs checks.
- `tests/contract.test.ts`: the four names added to COMPONENTS, so CL-2 (public names) and CL-19 (story and docs per component) are red.
- Skeleton stories (`src/native/stories/<Name>.stories.tsx`) and docs pages (`docs/components/<Name>.md`) hold only a stub; the engineer fills them (Light, Dark, EasyView, Busy/Set).
- Red total: 99 failed, 36 passed across those two files. typecheck also red (missing exports) by design.
- Boundaries covered: empty strings, very long word, busy, no hint, no title, no button. No number or date inputs.
- Not covered: real device text scaling (jest only checks allowFontScaling is not false); manual case: on a phone with largest text size and Easy view, Chip and EmptyState wrap without cutting words.
- Env note: `tools/` does not exist here; `scripts/` was used instead, but `node scripts/agent-guard.mjs` was run (see run log).
- Hearth sources: Chip and SearchField live in Hearth app/src/screens (ShareKinds.tsx, GalleryTop.tsx), not ui/.

QA-R1 | P2 | SearchField spec | a Hearth hint default "Opens search" is now a prop with no default; spec silent on whether a default exists | src/native/__tests__/kitGaps1.test.tsx
QA-R2 | P2 | Chip spec | spec silent on how a very long unbroken word behaves beyond numberOfLines 2 (clipped) | none
