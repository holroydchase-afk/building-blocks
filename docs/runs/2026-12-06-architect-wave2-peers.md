# Architect review, PR #138 (Wave 2 item 5a), 2026-12-06
Verdict: fix first (one P1). See the hand-back for the full list.
- ARCH-R1 P1: src/platform/storage.ts and secureSession.ts require() the two now-optional packages bare (no try/catch). Metro resolves require() at bundle time, so a native app that reaches /platform without them fails to bundle ("Unable to resolve module"), not at first use. Use the datepickerNative pattern (require inside try/catch) and throw a clear "install X" error.
- ARCH-R2 P2: CL-19/CL-20 resolution checks are weak: npm auto-installs required peers, and the CL-20 negative control is simulated on the map, not by a real install.
- ARCH-R3 P2: no test imports /platform with the optional peers absent.
- ARCH-R4 P2: GETTING-STARTED says the packages are loaded "only when you use" storage, but secureSessionStorage is a module-level default whose first use is the first call; say so.
- CL-20 widening (./app-kit, ./media/expo): justified.
