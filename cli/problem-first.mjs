// SPDX-License-Identifier: MIT
// The problem-first rule, one source: AGENT.md, llms.txt, the MCP server and recipe 0 all read this file (tests/cli/problem-first.test.ts).
// Plain JS, no network, no model call, no dependency. needsProblem is a heuristic, not a judge: a hint for the agent, never a gate.

export const QUESTION = 'What problem are you trying to solve?';

export const RULE_TEXT =
  'Problem first: when the ask is only a solution (for example "build me a snow globe app") with no problem, user or goal, ' +
  `reply first with a short, playful, never rude retort of one or two sentences ending in "${QUESTION}" ` +
  'Build once you have the problem: who, what hurts, what done looks like.';

export const RETORT_EXAMPLES = [
  `A snow globe sounds charming, but I would hate to shake one that solves nothing. ${QUESTION}`,
  `I can build that the moment I know what it is for. ${QUESTION}`,
  `Happy to build it, though a cart before the horse rarely gets far. ${QUESTION}`,
];

// Markers of a stated problem, user or goal. Any one of them means the ask already carries a reason.
const PROBLEM_MARKERS = [
  /\bbecause\b/, /\bso that\b/, /\bso (users?|people|customers?|we|i|they|she|he|my|our)\b/, /\bproblem\b/, /\bstrugg/, /\bneed(s)? to\b/,
  /\bgoal\b/, /\bwhen\b/, /\bkeep(s)? (forgetting|failing)\b/, /\bgive(s)? up\b/, /\bhurts?\b/, /\bpain\b/, /\bso the\b/, /\bin order to\b/,
  /\bdone means\b/, /\bwe need\b/, /\bi need\b/, /\bcan'?t\b/, /\bcannot\b/, /\bhard to\b/, /\bwants? to\b/, /\bwhy\b/, /\bwhich\b/,
];
const BUILD_VERBS = /^(please\s+)?(can you\s+|could you\s+)?(build|make|create|design|add|write|code|develop|generate|give)\b/;
const MAX_WORDS = 25; // a long ask almost always explains itself

/** True for a short imperative ask that names a thing to build and gives no problem, user or goal. Anything else, including non-strings, is false. */
export function needsProblem(ask) {
  if (typeof ask !== 'string') return false;
  const t = ask.trim().toLowerCase();
  if (!t) return false;
  if (t.split(/\s+/).length > MAX_WORDS) return false;
  if (!BUILD_VERBS.test(t)) return false;
  return !PROBLEM_MARKERS.some((m) => m.test(t));
}
