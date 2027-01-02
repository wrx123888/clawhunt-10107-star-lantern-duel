// Reproducible statistics for Q03. Run: node tests/stats.mjs
import { createGame, DECK_IDS, START_HP, TURN_CAP } from "../reference/js/core.js";
import { runAiTurn } from "../reference/js/ai.js";

const deck = [...DECK_IDS].sort().join(",");
function checkState(s) {
  if (s.turn < 1 || s.turn > TURN_CAP) throw new Error(`turn cap: ${s.seed}`);
  for (const pl of Object.values(s.players)) {
    const got = [...pl.hand, ...pl.deck, ...pl.discard].sort().join(",");
    if (got !== deck) throw new Error(`card conservation: ${s.seed}`);
    for (const n of [pl.hp, pl.shield]) {
      if (!Number.isInteger(n) || n < 0 || n > START_HP) throw new Error(`out of range: ${s.seed}`);
    }
  }
}
function finish(seed, guardLimit = 120) {
  const state = createGame(seed);
  let guard = 0;
  checkState(state);
  while (!state.winner && guard++ < guardLimit) {
    runAiTurn(state, state.active);
    checkState(state);
  }
  if (!state.winner) throw new Error(`no result: ${seed}`);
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
if (Object.values(outcomes).filter(n => n > 0).length < 2) throw new Error("Q03: only one outcome");
console.log(JSON.stringify({
  checkedEveryTurn: ["card multiset", "hp", "shield", "turn"],
  node: process.version,
  invariantSeeds: 24,
  terminationSeeds: 120,
  outcomes,
  endReasons,
  maxTurns,
  minTurns,
  distinctStates: distinctStates.size,
}, null, 2));
