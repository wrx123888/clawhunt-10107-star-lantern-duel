// Reproducible statistics for Q03. Run: node tests/stats.mjs
import { createGame } from "../reference/js/core.js";
import { runAiTurn } from "../reference/js/ai.js";

function finish(seed, guardLimit = 120) {
  const state = createGame(seed);
  let guard = 0;
  while (!state.winner && guard++ < guardLimit) runAiTurn(state, state.active);
  return state;
}

const outcomes = { you: 0, rival: 0, draw: 0 };
const endReasons = {};
const distinctStates = new Set();
for (let n = 1; n <= 24; n++) {
  const seed = `invariant-${n}`;
  const a = finish(seed);
  const b = finish(seed);
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`nondeterministic: ${seed}`);
  outcomes[a.winner]++;
  distinctStates.add(`${a.winner}-${a.turn}`);
}
let minTurns = Infinity;
let maxTurns = 0;
for (let n = 1; n <= 120; n++) {
  const s = finish(`termination-${n}`);
  if (!s.winner) throw new Error(`seed did not terminate: ${n}`);
  endReasons[s.endReason] = (endReasons[s.endReason] || 0) + 1;
  minTurns = Math.min(minTurns, s.turn);
  maxTurns = Math.max(maxTurns, s.turn);
}
console.log(JSON.stringify({
  node: process.version,
  invariantSeeds: 24,
  terminationSeeds: 120,
  outcomes,
  endReasons,
  maxTurns,
  minTurns,
  distinctStates: distinctStates.size,
}, null, 2));
