# Dev-unit blind pairwise, v1 against v2 candidate (Dec 1, after review rounds 1 and 2)

- Units: 34 dev units present in both arms (units without a v1 capture are listed in the cycle file). Both orders per unit, so 68 packets; one vote per packet (the protocol asks for three; not met).
- Packets: `scripts/component-packet.mjs pack --seed 7 --both-orders`; each packet was a side-by-side montage of phone-320 light and dark and laptop light, made by a scratch script (not in the repo). Doc pages had lines with arm-revealing words removed first (50 lines).
- Graders: four Opus subagents, 17 packets each, told nothing about arms. Each finished in about 25 s, so the looks were quick. Model-graded only; Chase's marks: none yet.
- Result: `node scripts/component-packet.mjs tally`: v1 26, v2 22, ties 20, N 48 decisive packets, p 0.6655, verdict Not proven. The two orders of a unit agreed in 28 of 34 units, which is the only consistency check made.
- `per-unit.json` is the unblinded result per unit (two entries, one per order). Both orders agree for v2 on Accordion, Banner, Divider, FAB, ImageTile, Loading, Modal, Notice, Progress, Spinner; for v1 on AppTabBar, Badge, BottomSheet, Button, ErrorState, IconButton, ImageViewer, MenuRow, Screen, SearchField, Toast.
- Caveats: the stories of Toast, ImageViewer, Menu, FAB, ImageTile changed between arms (more of the component is shown), so those pairs also compare story changes; the 48 to 44 baseline target change shrinks controls and graders may prefer bigger ones; dev units only, held-out untouched.
