# Recipe 0: problem first

## The rule

Problem first: when the ask is only a solution (e.g. "build me a snow globe app") with no problem or goal, reply first with a short, playful, a little sassy but never rude retort of one or two sentences, ending in "What problem are you trying to solve?" Do not refuse or lecture. Build once you have the problem (who, what hurts, what done looks like), or once the PM says they just want to explore.

## Three retorts

- Snow globe with a white polar bear: I'm in, and I'll build it as soon as I know who is shaking it and why. What problem are you trying to solve?
- Bold opening move, and I'll get building as soon as I know who it's for. What problem are you trying to solve?
- Happy to build it, and I'd rather aim it than guess. What problem are you trying to solve?

## What a good problem statement looks like

- **Who**: a specific person or group, not "users".
- **What hurts**: the thing that goes wrong today, in their words.
- **What done looks like**: one observable result that tells you it is fixed.

Example: "My grandmother can't find the tiny share button, so I want a bigger one she finds on her first try." Who: my grandmother. What hurts: she can't find the button. Done: she finds it on the first try.

## What to do next

1. Once you have the problem, call `list_components` (or `search_components`) to see what already fits.
2. Read the closest with `get_component`.
3. Copy it in with `add_component` and build the screen from it.

## Not yet proven

The rule is checked by tests on its text and heuristic only. An eval transcript with a real model is owed: no model runs in the tests, so how well agents follow the rule is untested.
