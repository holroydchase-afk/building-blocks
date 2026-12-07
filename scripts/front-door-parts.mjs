// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FDF-1, FDF-10, FDF-12 (docs/product/SPEC-FRONT-DOOR-FINISH.md): the front door's one list of parts, generated at build time.
//
//   node scripts/front-door-parts.mjs                  rewrites the generated bits of site/public/front-door/index.html
//   node scripts/front-door-parts.mjs --check          exits non-zero (naming the part) when the page is out of step
//   options: --index <file>  the native index to read (default src/native/index.ts)
//            --page  <file>  the page (default site/public/front-door/index.html)
//
// What it derives: a part is a component exported from ./kit or ./components/* by src/native/index.ts (PascalCase value
// exports; a ToastProvider counts as Toast), plus the parts that have their own docs story but live behind another export
// (ALIASES). What it writes into the page: the parts-data JSON (name, description, group, import line, has-preview flag),
// the part count in the hero, the About text and the canvas label, and MACHINE_READY (whether machine.html sits beside the page).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? path.resolve(args[i + 1]) : dflt; };
const INDEX = opt('--index', path.join(ROOT, 'src', 'native', 'index.ts'));
const PAGE = opt('--page', path.join(ROOT, 'site', 'public', 'front-door', 'index.html'));
const STORIES = path.join(ROOT, 'src', 'native', 'stories');
const IMPORT_FROM = '@holroyd/building-blocks/native';

/** The parts the page draws a flat preview for (the page's PREV drawings). Every other part is a name-only card. */
export const PREVIEWED = ['Button', 'IconButton', 'MenuRow', 'Field', 'Choice', 'Checkbox', 'Notice', 'Toast', 'Loading', 'AlertDialog', 'Card', 'GroupedSection', 'Screen', 'BottomSheet', 'Accordion', 'Txt'];
/** Parts that have their own story but are another export in the index: name -> the export that backs it. */
const ALIASES = { Checkbox: 'Choice' };
/** group, one-line description. No numbers like "2 of 5", no product words. */
const DESCRIBE = {
  Button: ['Actions', 'Primary, secondary and quiet actions, 48 pt target.'],
  IconButton: ['Actions', 'A round icon action with a visible word beneath.'],
  MenuRow: ['Actions', 'A tappable settings row with label and chevron.'],
  Field: ['Inputs', 'Labelled text input with helper and error text.'],
  Choice: ['Inputs', 'Pick one from a short list.'],
  Checkbox: ['Inputs', 'A labelled on/off box that scales with text size.'],
  Notice: ['Feedback', 'An inline message: info, success or problem.'],
  Toast: ['Feedback', 'A short message that clears itself.'],
  Loading: ['Feedback', 'A spinner with a spoken status.'],
  AlertDialog: ['Feedback', 'Ask before something that cannot be undone.'],
  Card: ['Layout', 'A raised container for one item.'],
  GroupedSection: ['Layout', 'A titled group of rows.'],
  Screen: ['Layout', 'Page frame with safe areas and scrolling.'],
  BottomSheet: ['Layout', 'A panel that slides up from the bottom.'],
  Accordion: ['Layout', 'Sections that open and close.'],
  Txt: ['Layout', 'Text with named styles that scale.'],
  AddCard: ['Actions', 'An empty card that is one big button for adding the first item.'],
  AddTile: ['Actions', 'An outlined add tile that sits beside small items.'],
  Link: ['Actions', 'Underlined text that opens a page or runs an action.'],
  Menu: ['Actions', 'A list of actions that opens from a button.'],
  PullToRefresh: ['Actions', 'Pull a list down to refresh, with a visible Refresh button too.'],
  SwipeableRow: ['Actions', 'A row that reveals actions on swipe, with a More button as well.'],
  FAB: ['Actions', 'One floating main action above the tab bar.'],
  Chip: ['Inputs', 'A small pill to pick or toggle.'],
  SearchField: ['Inputs', 'A text box for typing a query, with a clear button.'],
  ButtonGroup: ['Inputs', 'Joined buttons: attached actions or a segmented toggle.'],
  Combobox: ['Inputs', 'A text field that narrows a list of options as you type.'],
  DatePicker: ['Inputs', 'A field that opens a date and time picker.'],
  InputGroup: ['Inputs', 'A text field joined to a prefix or suffix such as a unit.'],
  OtpInput: ['Inputs', 'One-time code entry drawn as one box per digit.'],
  PasswordField: ['Inputs', 'A password field with a Show or Hide word.'],
  Rating: ['Inputs', 'A row of marks showing a value, read-only or tappable.'],
  Select: ['Inputs', 'A field that shows the current choice and opens a list.'],
  Slider: ['Inputs', 'Pick a number in a range by drag, tap or arrow keys.'],
  Switch: ['Inputs', 'A standalone on and off control with a visible word.'],
  Textarea: ['Inputs', 'A several-line field that grows to a limit.'],
  EmptyState: ['Feedback', 'A friendly message and one action for a screen with nothing in it.'],
  ErrorState: ['Feedback', 'A message with a retry action for a screen that failed to load.'],
  Banner: ['Feedback', 'A full-width message that stays until the app removes it.'],
  Progress: ['Feedback', 'A bar for how far along something is.'],
  Skeleton: ['Feedback', 'A quiet placeholder shape shown while content loads.'],
  Spinner: ['Feedback', 'The bare busy indicator, without words.'],
  ListRow: ['Layout', 'A list row: icon, title, subtitle, value, badge and chevron.'],
  MenuLine: ['Layout', 'The thin line between two menu rows.'],
  Row: ['Layout', 'Children side by side with a spacing gap.'],
  Stack: ['Layout', 'Children one under the other with a spacing gap.'],
  Carousel: ['Layout', 'Slides that page sideways, with Previous and Next buttons.'],
  Divider: ['Layout', 'A one point hairline, optionally with a word in the middle.'],
  KeyboardAvoidingForm: ['Layout', 'A form that moves out of the on-screen keyboard\u2019s way.'],
  Modal: ['Layout', 'A dialog over the screen with a visible Close.'],
  Popover: ['Layout', 'A small panel opened from a button, with a visible Close.'],
  StickySectionList: ['Layout', 'A sectioned list whose headers stay at the top.'],
  AppTabBar: ['Navigation', 'The floating bottom bar: an icon and a word per section.'],
  BackButton: ['Navigation', 'A chevron and the previous place\u2019s name, as a plain button.'],
  ScreenHeader: ['Navigation', 'A screen title with an optional subtitle that folds on scroll.'],
  Stepper: ['Navigation', 'Where you are in a few steps, with the step names beneath.'],
  Tabs: ['Navigation', 'A row of tabs that switch the content below.'],
  AvatarTile: ['Display', 'A tile for a group of people: avatars and the whole name.'],
  Avatar: ['Display', 'A person\u2019s picture, or their letters on a soft disc.'],
  Badge: ['Display', 'A small count pill, or a word that says something is new.'],
  DateStamp: ['Display', 'A small month and day stamp for a card\u2019s corner.'],
  ImageTile: ['Display', 'A rounded picture tile with an optional caption.'],
  ImageViewer: ['Display', 'A full-screen look at one picture of several, with zoom and Close.'],
  Mosaic: ['Display', 'A tidy grid that lays out a few pictures at once.'],
};

/** Names exported as components by the index, in file order. */
export function deriveNames(indexText, storiesDir = STORIES) {
  const hasStory = (n) => fs.existsSync(path.join(storiesDir, `${n}.stories.tsx`));
  const out = [];
  for (const m of indexText.matchAll(/export\s*\{([^}]*)\}\s*from\s*'\.\/(kit|components\/[A-Za-z]+)'/g)) {
    for (const raw of m[1].split(',')) {
      let n = raw.trim();
      if (!/^[A-Z][A-Za-z0-9]*$/.test(n)) continue; // types, hooks and CONSTANTS are not parts
      if (n.endsWith('Provider')) { n = n.slice(0, -'Provider'.length); if (!n || !hasStory(n)) continue; }
      if (!out.includes(n)) out.push(n);
    }
  }
  for (const [alias, backing] of Object.entries(ALIASES)) if (out.includes(backing) && hasStory(alias) && !out.includes(alias)) out.push(alias);
  return out;
}

export function buildParts(names) {
  const unknown = names.filter((n) => !DESCRIBE[n]);
  if (unknown.length) throw new Error(`front-door-parts: add a group and a one-line description for ${unknown.join(', ')} to DESCRIBE in scripts/front-door-parts.mjs`);
  const backing = (n) => ALIASES[n] ?? n;
  return names.map((n) => ({ n, d: DESCRIBE[n][1], g: DESCRIBE[n][0], i: `import { ${backing(n)} } from '${IMPORT_FROM}';`, p: PREVIEWED.includes(n) }));
}

/** The page with its generated bits rewritten for this list and this machine-page state. */
export function applyToPage(page, parts, machineReady) {
  const n = String(parts.length);
  const json = `[\n${parts.map((p) => JSON.stringify(p).replace(/</g, '\\u003c')).join(',\n')}\n]`;
  const swaps = [
    [/(<script type="application\/json" id="parts-data">)[\s\S]*?(<\/script>)/, (_m, a, b) => `${a}${json}${b}`],
    [/<!--n-->\d*<!--\/n-->/g, () => `<!--n-->${n}<!--/n-->`],
    [/aria-label="\d+ Building Blocks parts/, () => `aria-label="${n} Building Blocks parts`],
    [/const MACHINE_READY=(?:true|false);/, () => `const MACHINE_READY=${machineReady};`],
  ];
  let out = page;
  for (const [re, fn] of swaps) {
    if (!re.test(out)) throw new Error(`front-door-parts: the page has no place for ${re}`);
    out = out.replace(re, fn);
  }
  return out;
}

const partsIn = (page) => { try { return JSON.parse(page.match(/id="parts-data">([\s\S]*?)<\/script>/)?.[1] ?? '[]'); } catch { return []; } };

function main() {
  const parts = buildParts(deriveNames(fs.readFileSync(INDEX, 'utf8')));
  const page = fs.readFileSync(PAGE, 'utf8');
  const machineReady = fs.existsSync(path.join(path.dirname(PAGE), 'machine.html'));
  const next = applyToPage(page, parts, machineReady);
  if (args.includes('--check')) {
    if (next === page) { console.log(`front-door-parts: ok, ${parts.length} parts, machine page ${machineReady ? 'present' : 'not yet'}`); return 0; }
    const have = new Set(partsIn(page).map((p) => p.n)); const want = new Set(parts.map((p) => p.n));
    const gone = [...have].filter((x) => !want.has(x)); const added = [...want].filter((x) => !have.has(x));
    if (gone.length) console.error(`front-door-parts: the page lists ${gone.join(', ')}, which the native index no longer exports`);
    if (added.length) console.error(`front-door-parts: the native index exports ${added.join(', ')}, which the page does not list`);
    console.error('front-door-parts: the page is out of date; run `node scripts/front-door-parts.mjs` and commit it');
    return 1;
  }
  fs.writeFileSync(PAGE, next);
  console.log(`front-door-parts: wrote ${parts.length} parts (${parts.filter((p) => p.p).length} with previews), machine page ${machineReady ? 'present' : 'not yet'}`);
  return 0;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { try { process.exitCode = main(); } catch (e) { console.error(String(e.message ?? e)); process.exitCode = 1; } }
