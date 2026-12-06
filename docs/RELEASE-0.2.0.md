# Building Blocks 0.2.0

Install: `npm install github:holroydchase-afk/building-blocks#v0.2.0` (pin the tag or a full commit; never track `main`). New apps from `building-blocks create` pin to the tag of the version that generated them.

## What is new since 0.1.0
- Foundation: base target 44 pt (`theme.minTarget`), `tokensExtra` (motion with reduce motion, state, focus, z-order, elevation, 27 contrast-tested palette extras over 40 palettes). Easy view is set aside and comes back later as an opt-in preset; `MIN_TARGET` (48) is unchanged.
- 30 new `/native` components, each with a story, a docs page in `docs/components/` and tests over 40 theme sets: Textarea, Progress, Toast, Switch, Divider, Link, Spinner, Tabs, Modal, Select, Menu, Accordion, Slider, AppTabBar, ImageViewer, Avatar, FAB, Skeleton, Popover, Rating, PullToRefresh, StickySectionList, PasswordField, KeyboardAvoidingForm, Banner, Stepper, OtpInput, SwipeableRow, Carousel, DatePicker.
- DatePicker: built-in calendar everywhere; the phone's own picker through the optional subpath `@holroyd/building-blocks/datepicker-native` and the optional peer `@react-native-community/datetimepicker ~9.2.2`. Apps that skip it need nothing.
- Pure date helpers in `/app-kit` (`dateMath`).

## Not proven
Device checks (VoiceOver, TalkBack, a real phone, the native date picker, right-to-left on a device) are open; components were checked in jest and a browser harness. Open P2 findings are listed in `docs/runs/`.

## Upgrading from 0.1.0
No breaking changes expected: additions only. `package-lock.json` gains the optional peer as a devDependency of this repo only.

## Tagged
Tagged `v0.2.0` by Chase on Dec 1 at c94ac59 (main after #72), so the tag also includes the old `create-app` bin (its npx entry; the next tag drops it for the one `building-blocks` bin), `export:web`, the web dependencies and `scripts/check-expo-go.sh` (#72).
