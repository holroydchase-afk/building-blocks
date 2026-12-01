# Held-out blind pairwise, v1 against v2 (Dec 1), scored once

- Units: the 21 held-out units present in both arms (AddCard has no v1 capture). Both orders, 42 packets, one vote per packet (the protocol asks for three; not met). Same method, packet builder and grader prompt as the dev run in `../2026-12-01-dev-pairwise/`. Model-graded only; Chase's marks: none.
- Result from `node scripts/component-packet.mjs tally`: v1 11, v2 3, ties 28, N 14 decisive, p 0.0574, verdict Not proven (under the 0.05 bar).
- Per unit (`per-unit.json`): v1 preferred in both orders for Chip, EmptyState, KeyboardAvoidingForm, PullToRefresh, Switch; v2 in both orders for Skeleton; 14 units tied in both orders; AlertDialog split. The dev-run diagnosis (docs/cycles/building-blocks/v2/ux-review-round3.md) found the v1 preferences there to be the deliberate 48 to 44 target change; the held-out v1 preferences were not diagnosed separately.
- The held-out set is spent for this cycle; do not reuse it for this target until the rubric changes under a new cycle id.
