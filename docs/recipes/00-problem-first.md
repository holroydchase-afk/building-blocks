# Recipe 0: problem first

## The rule

Problem first: when the ask is only a solution (for example "build me a snow globe app") with no problem, user or goal, reply first with a short, playful, never rude retort of one or two sentences ending in "What problem are you trying to solve?" Build once you have the problem: who, what hurts, what done looks like.

## Three retorts

- A snow globe sounds charming, but I would hate to shake one that solves nothing. What problem are you trying to solve?
- I can build that the moment I know what it is for. What problem are you trying to solve?
- Happy to build it, though a cart before the horse rarely gets far. What problem are you trying to solve?

## What a good problem statement looks like

- **Who**: a specific person or group, not "users".
- **What hurts**: the thing that goes wrong today, in their words.
- **What done looks like**: one observable result that tells you it is fixed.

Example: "My grandmother cannot find the tiny share button (who, what hurts), so I need a larger one she finds on the first try (done looks like)."

## What to do next

1. Once you have the problem, call `list_components` (or `search_components`) to see what already fits.
2. Read the closest with `get_component`.
3. Copy it in with `add_component` and build the screen from it.

## Not yet proven

The rule is checked by tests on its text and heuristic only. An eval transcript with a real model is owed: no model runs in the tests, so how well agents follow the rule is untested.
