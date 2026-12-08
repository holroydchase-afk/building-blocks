# Agent-native CLI review, round 1 (2026-12-08)

Hi Chase, I'm the ux-reviewer. I reviewed the words and shapes an agent or developer meets on claude/project-thread-0cs59x @ 9f06f98: the `registry` JSON, the `mcp` tools (names, descriptions, results, errors), `--help`, and the AGENT.md, README, GETTING-STARTED and llms.txt additions with the MCP config snippet. Not code review.

Method: I ran the real thing against a throwaway Expo app (package.json with `expo`, `src/`): `registry`, `--help`, and `mcp` over stdio with hand-written JSON-RPC (initialize, tools/list, list, search, get, add, dry_run, bad arguments, wrong folder). There are no screens, so no screenshots; ux-rules and ux-shots do not apply. Agent = the least tech-savvy persona here: an agent that has only AGENT.md and a client with no memory of this repo (draft persona, confirm with Chase). Harshest critic = a senior developer who has used shadcn's CLI and MCP.

## The test: AGENT.md only, list, get, add
1. Reads AGENT.md. Finds the `mcp` bullet and the JSON config. Works, if the client launches the server with the app's root as its folder and the clone sits next to the app (see UXR-R3).
2. `list_components`: 77 rows, `- Name (slug): one-line summary`. Clear.
3. `get_component` Chip: works, 128 KB (UXR-R4).
4. `add_component` date-picker in an app with no `building-blocks.json`: runs init first and says so, then adds. No second command needed. AN-11 holds.
5. The result then tells the agent to run "Next: building-blocks add <component>" after it has just added one, and two different `npx expo install` lines (UXR-R2).
Verdict on the test: pass for list, get and add with no extra step, with the wrap-ThemeProvider and `expo install` steps left, which are real and unavoidable. Search is where an agent first stumbles (UXR-R1).

## Verdict: Needs changes (score 7/10, bar 8)
- Agent with AGENT.md only: can list, get and add first try. Stumbles on a natural two-word search, on mixed-up CLI instructions in tool results, and on a config snippet that assumes a sibling clone and the client's working folder.
- Developer typing commands: `--help` is plain and complete; errors name the problem and a next step. Good, with the gaps below.
- Critic: "You told an agent to run a CLI command from inside the tool that already did it."

Evidence for what is good, so it is not re-litigated: unknown names get a did-you-mean in both CLI and MCP (`Buton` -> `Button`); a collision refuses and names both; argument errors say which argument and point to the schema; `isError` is used for refusals, JSON-RPC errors only for protocol faults; tool annotations mark the three reads read-only and `add_component` non-destructive; `dir: ../x` is refused with "nothing was written".

## Findings
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UXR-R1 | P1 | G6+H9 (Nielsen: help recover) | `search_components` | `{"query":"date picker"}` returns "0 components match "date picker". Try list_components." although DatePicker exists; `calendar` also 0. Agents search in plain phrases. The whole query is matched as one substring, so a space kills it; the dead end names no nearest match | Split the query on spaces, hyphens and underscores; a component matches when every word hits its name, slug or summary (any-word as the fallback, ranked lower). On 0 results reuse `suggest()` and say "Did you mean: DatePicker?" |
| UXR-R2 | P1 | G12+CLEAN-5 | `add_component` result text | The text is the CLI's and tells the agent things that are wrong in this place: "Next: building-blocks add <component>" appears after init, in the middle of a call that is already adding one; two separate `npx expo install` lines (init: `expo-symbols`; add: `expo-symbols react-native-safe-area-context`) although AGENT.md promises "the one `npx expo install` line"; "Import, written for your root file (App.tsx)" for a component you import where you use it. An agent may run a second command or two installs | In MCP mode: drop "Next:"; one merged install line for the whole call (union of packages); say "Import where you use it:". First line states the outcome ("Added DatePicker: 11 files written, 7 identical, theme foundation set up first.") |
| UXR-R3 | P1 | G6+D6 | MCP config snippet, AGENT.md, README, GETTING-STARTED, llms.txt; `add_component` in the wrong folder | The snippet is `"args": ["../building-blocks/cli/bin.mjs", "mcp"]`: it needs a sibling clone and a client that starts servers in the app's root (Claude Desktop and others do not). When the folder is wrong the tool says "This folder is not an Expo app (no package.json). Run this from the folder that holds your app's package.json." The agent cannot change the server's folder, the message never says which folder it looked in, and no tool argument fixes it | Error: "building-blocks mcp is running in <abs folder>, which has no package.json. Start the server from the app's root, or give an absolute path in args." Snippet: give the Claude Code one-liner `claude mcp add building-blocks -- node ../building-blocks/cli/bin.mjs mcp` beside the JSON, and say once that the path is relative to the app's root. When a tag ships the bin, offer the `npx github:...#<tag> mcp` form so there is no clone step |
| UXR-R4 | P2 | C4 (agent context) | `get_component` | Result is every file in the closure as full text: median component 126 KB of source, largest (DatePicker) 158 KB, and it repeats the foundation files `init` already copied (tokens, theme, kit). 128 KB came back for Chip, sent as text and again as structuredContent. A first look costs tens of thousands of tokens when the docs page would do | Default: docs markdown, file list with sizes, packages. Add optional `files: ["native/components/Chip.tsx"]` (or `include_source: true`) for the text. Mark files `init` already provides |
| UXR-R5 | P2 | agent-native | `add_component` result | Prose only, no `structuredContent`, while `get_component` has it. An agent must parse "write ..." lines to learn what changed or what to install | Add `structuredContent`: `{initRan, written[], identical, kept[], imports[], install: "npx expo install ..." or null}`; keep the text |
| UXR-R6 | P2 | D6 (one name, one place) | `list_components` vs `list` vs `add_component` | `list` prints hooks and tokens (AGENT.md says so); `list_components` shows components only; `add_component useTheme` works but `get_component useTheme` says "Unknown component". An agent cannot find or read a hook through MCP | Let `list_components` take `kind: "component" \| "hook" \| "token" \| "all"` (default component), and let `get_component` read any exported name; or say in both descriptions that hooks and tokens are added by name only |
| UXR-R7 | P2 | G6 | CLI and MCP small gaps | (a) `registry --json` fails "Unknown option --json" though registry is JSON already; agents try `--json` first. (b) `registry` entries have no one-line summary (MCP rows do), so a CLI-only agent must open every docs page. (c) `mcp` run in a terminal is silent and looks hung. (d) `search_components` with a short query returns 10 and says "10 components" with no "showing 10 of 77" | (a) accept `--json` on `registry` and `list` and ignore it; (b) add `summary` to each manifest entry (bump nothing: it is additive); (c) when stdin is a TTY write one stderr line "building-blocks mcp: waiting for an MCP client on stdin (Ctrl-C to stop)"; (d) "Showing 10 of 77. Narrow the query." |
| UXR-R8 | P2 | T1+G12 | AGENT.md "Install" and "Copy into an existing app" | The Install line uses `#<tag>` with no value, and no existing tag has the `building-blocks` bin (v0.3.0's package.json bin is `create-app`; `cli/` is not in the tag), so `npx github:...#<tag> ...` cannot work today; the "Copy into an existing app" section is the only working path but is the second section and a dense eight-bullet block. An agent cannot tell when to copy (own the source) and when to install (import) | Open AGENT.md with a 4-line "Quick start for agents" (config snippet, then list, get, add, in that order) and one sentence on copy vs import. In Install, say "from a clone until a tag with the bin ships" instead of `<tag>` |

Not findings: the `privacy: null` field is reserved by spec; `add_component` taking one name per call is a spec choice (AN-9); the Node 22.18 note for `create` only is stated correctly.

## Cut list
- AGENT.md and README and GETTING-STARTED and llms.txt all carry the same JSON snippet and nearly the same paragraph. Keep the full text in AGENT.md; in README and GETTING-STARTED keep one sentence and a link (buys: one place to fix when a tag ships the bin).
- "Next: building-blocks add <component>" in MCP results: remove (UXR-R2).
- `--help` `mcp` line repeats the tool names also listed in AGENT.md: shorten to "run the MCP server on stdio for an agent". Buys a shorter help.

## Evidence
- Measured: `registry` 53,912 bytes, 77 components, 3 with no docs page; `list_components` 9,815 bytes; Chip `get_component` 128,693 bytes (272,759 bytes for the six calls in one run, because text and structuredContent repeat it); closure source median 126,213 bytes, max 158,048 (DatePicker), min 552; `search_components` for "date picker" and "calendar" 0 results, "modal" and "text input" 1 each; `add_component` with a missing config in a dry run printed init then add; install lines printed: 2 for one call; `mcp` with closed stdin exits 0 with no output.
- Inferred, confirm with a real client: which working folder Claude Desktop, Cursor and Claude Code give a server started from this snippet. Not checked: a live MCP client session.
- Before and after shots: none, there is no screen; re-run the same stdio script after the fix.

## Acceptance criteria
- AC-R1: Given `search_components` `{"query":"date picker"}` and `{"query":"Date-Picker"}`, Then DatePicker is the first result; Given a query with no match, Then the text names up to 3 near names when any exist (auto).
- AC-R2: Given `add_component` on an app with no building-blocks.json, Then the text contains no "Next: building-blocks", contains exactly one `npx expo install` line whose packages are the union of init and the component, and says "Import where you use it" (auto).
- AC-R3: Given the server started in a folder with no package.json, Then the error contains the absolute folder it used and the words "app's root"; Given AGENT.md, README and GETTING-STARTED, Then each snippet is identical to the one in AGENT.md or links to it (auto).
- AC-R4: Given `get_component` `{name:"Chip"}`, Then the default result is under 20 KB and lists every file with its size; Given `files:[one path]`, Then only that file's text is returned (auto).
- AC-R5: Given `add_component`, Then `structuredContent` has `initRan`, `written`, `identical`, `kept`, `imports`, `install` (auto).
- AC-R6: Given `useTheme`, Then `list_components` with `kind:"hook"` lists it and `get_component` reads it (auto).
- AC-R7: Given `registry --json`, Then exit 0 and the same stdout as `registry`; Given 11 or more matches, Then the text says "Showing 10 of N" (auto).
- AC-R8: Given AGENT.md, Then its first section is the quick start with the config snippet and "list, get, add", and it contains no `#<tag>` placeholder (auto, extends tests/agent-docs.test.ts).

## For Chase
- Nothing needed from you. Three P1s for the engineer: two-word search finds nothing, the add result tells agents to run a second command and two installs, and the config snippet assumes a sibling clone and the client's folder.
- Please try the snippet once in the client you use and tell me which folder it starts in (I could not run a live client).

Hard rules checked: CLEAN-1 pass (tool results and AGENT.md sections separated by blank lines, one fact per line), CLEAN-2 not verifiable (text surface, no rendered type; the markdown has no font choices), CLEAN-3 not verifiable (no color; CLI output is uncolored plain text), CLEAN-4 pass (list rows all follow `- Name (slug): summary`; help columns share one left edge), CLEAN-5 fail (UXR-R2, UXR-R6: CLI wording inside MCP results, and list vs list_components differ)

```findings
verdict: Needs changes
score: 7/10
UXR-R1 | P1 | G6+H9 | search_components | "date picker" and "calendar" return 0 though DatePicker exists; whole query matched as one substring | Split query into words, match all words, fall back to any word, and on 0 results suggest near names
UXR-R2 | P1 | G12+CLEAN-5 | add_component result | Result tells agent "Next: building-blocks add", prints two npx expo install lines against the promised one, says "root file" for a component import | Drop Next, merge to one install line, say "Import where you use it", lead with one outcome sentence
UXR-R3 | P1 | G6+D6 | MCP config snippet and wrong-folder error | Snippet needs a sibling clone and the client's folder to be the app root; error never names the folder it used and the agent cannot change it | Name the folder in the error, add the claude mcp add one-liner, say the path is relative to the app root, offer npx form once a tag ships the bin
UXR-R4 | P2 | C4 | get_component | Returns 126 KB median and 158 KB max of source, including files init already copied, twice over | Default to docs, file list with sizes and packages; add files or include_source option to get text
UXR-R5 | P2 | agent-native | add_component result | Prose only while get_component has structuredContent | Add structuredContent with initRan, written, identical, kept, imports, install
UXR-R6 | P2 | D6 | list_components vs list vs get_component | Hooks and tokens are listed by CLI list and added by add_component but cannot be listed or read through MCP | Add a kind option to list_components and let get_component read any export, or say so in the descriptions
UXR-R7 | P2 | G6 | registry, mcp, search_components | registry --json errors, registry has no summaries, mcp in a terminal looks hung, search truncates at 10 without saying | Accept --json, add summary to manifest, one stderr hint when stdin is a TTY, say Showing 10 of N
UXR-R8 | P2 | T1+G12 | AGENT.md Install and top | Install uses #<tag> with no value and no tag has the building-blocks bin; the agent path starts in the second section | Open with a quick start for agents, and say from a clone until a tag ships the bin
```

```uxrun
date: 2026-12-08
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: agent-native CLI: registry, mcp list/search/get/add, --help, AGENT.md quick path | laptop | none (text surfaces, no screens)
finding: UXR-R1 | P1 | G6+H9 | docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md | "date picker" returns 0 | Word-split search with near-name suggestions
finding: UXR-R2 | P1 | G12+CLEAN-5 | docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md | add result says Next, two install lines | One install line, MCP wording
finding: UXR-R3 | P1 | G6+D6 | docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md | snippet assumes sibling clone and client folder; wrong-folder error names no folder | Name folder, one-liner, relative-path note
finding: UXR-R4 | P2 | C4 | docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md | get_component 126 KB median | Docs and file list by default
finding: UXR-R5 | P2 | agent-native | docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md | add result has no structuredContent | Add structuredContent
finding: UXR-R6 | P2 | D6 | docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md | hooks and tokens not listable or readable via MCP | kind option, get any export
finding: UXR-R7 | P2 | G6 | docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md | registry --json error, no summaries, silent mcp, silent truncation | Four small fixes
finding: UXR-R8 | P2 | T1+G12 | docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md | #<tag> placeholder, quick start buried | Quick start first
verdict: Needs changes
rechecked: no
escalated: yes
escalation_reason: harness showed no token or cost count
```

```agentrun
date: 2026-12-08
agent: ux-reviewer
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: agent-native CLI on claude/project-thread-0cs59x @ 9f06f98: registry JSON, mcp tools and results, --help, AGENT.md, README, GETTING-STARTED, llms.txt, run over stdio against a throwaway Expo app
tool: agent-guard | ok | kill ux-reviewer not tripped
tool: agent-guard | ok | cost cap checked, escalated yes (no count shown)
verdict: Needs changes
findings: 8
p0: 0
artifact: docs/runs/2026-12-08-ux-reviewer-agent-native-cli.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
