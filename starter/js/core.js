// PIK10107 optional starter — contracts only, NO reference rules.
// Implement after reading ../assets/input/card-sheet.csv and ../task.md.
// Do not mutate inputs on rejected actions; never use Math.random or system time.

export const GAME_ID = "PIK10107";

/** @todo Return a plain JSON game state for seed, with the player to move first. */
export function createGame(_seed = GAME_ID) {
  throw new Error("NOT_IMPLEMENTED: createGame");
}

/** @todo Validate and apply one card play; return state or throw without mutation. */
export function playCard(_state, _actor, _handIndex) {
  throw new Error("NOT_IMPLEMENTED: playCard");
}

/** @todo Advance turns, enemy action ownership, combo/turn-cap, and winner. */
export function endTurn(_state) {
  throw new Error("NOT_IMPLEMENTED: endTurn");
}
