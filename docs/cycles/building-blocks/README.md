# Blind pairwise packets for component units

`scripts/component-packet.mjs` builds the blind v1-vs-v2 packets for rubric item 8 and tallies the grades. It never calls a model or the network.

Pack. Each arm folder holds `<Unit>/props.md`, `<Unit>/docs.md` and `<Unit>/shots/*.png` (same shot names in both arms). Use a new, empty OUT every run:

    node scripts/component-packet.mjs pack --v1 DIR1 --v2 DIR2 --units docs/cycles/building-blocks/units.txt --out OUT --seed 7 --both-orders

Graders see only `OUT/packets/p-NN/{X,Y}/`. `OUT/key.json` (which arm is X or Y) stays with the coordinator until grading is done. Units missing from an arm, or with different shot names, are skipped and named on stdout. A symlink, a secret or an arm-revealing word (v1, v2, before, after, old, new, a model name, a version or commit id) stops the run with exit 2 and writes nothing: fix the file and rerun.

Tally. Graders write one line per pair, `p-01 | X`, `Y` or `tie`, and every pair must be graded:

    node scripts/component-packet.mjs tally --grades grades.txt --key OUT/key.json

It prints grader lines, wins per arm, ties, N (decisive pairs), the exact two-sided sign-test p and a verdict: Better, Worse, No difference, or Not proven (N under 6, or p of 0.05 or more).
