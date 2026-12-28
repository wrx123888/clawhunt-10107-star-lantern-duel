// PIK10107 optional starter — deterministic one-ply AI contract only.
// Do not read the future deck, use randomness, or inspect wall-clock time.

/** @todo Return best legal hand index for actor, or null to end the turn. */
export function chooseAction(_state, _actor = _state?.active) {
  throw new Error("NOT_IMPLEMENTED: chooseAction");
}

/** @todo Repeat legal positive-value plays, then end turn; never act out of turn. */
export function runAiTurn(_state, _actor = _state?.active) {
  throw new Error("NOT_IMPLEMENTED: runAiTurn");
}
