/*
 * 星灯牌局 · PIK10107 — deterministic opponent.
 * The rival uses a one-ply evaluation of every legal card, with a fixed
 * tie-break (lowest hand index). No Math.random, timers, or hidden state.
 */
import {
  cloneState, playCard, endTurn, playableIndices, other,
} from "./core.js";

/**
 * Score a position after one candidate action, from `actor`'s perspective.
 * Exported for tests and for the balance notebook.
 */
export function scoreAfter(before, after, actor) {
  if (after.winner === actor) return 1_000_000 - after.turn;
  if (after.winner === "draw") return -500_000;
  if (after.winner) return -1_000_000;
  const me0 = before.players[actor];
  const me1 = after.players[actor];
  const foe0 = before.players[other(actor)];
  const foe1 = after.players[other(actor)];
  const pressure0 = foe0.hp + foe0.shield;
  const pressure1 = foe1.hp + foe1.shield;
  const pressure = pressure0 - pressure1;
  const hpDamage = foe0.hp - foe1.hp;
  const shieldGain = me1.shield - me0.shield;
  const sigilGain = me1.sigil - me0.sigil;
  const hpGain = me1.hp - me0.hp;
  const cardAdvantage = me1.hand.length + 1 - me0.hand.length;

  let score = 0;
  score += hpDamage * 8.0;
  score += Math.max(0, pressure) * 1.5;
  score += shieldGain * (me1.hp <= 12 ? 2.6 : 1.45);
  score += sigilGain * 2.25;
  score += hpGain * 2.5;
  score += cardAdvantage * 1.8;
  if (after.playedThisTurn === 3 && !before.comboTriggered) score += 4.0;
  score += after.players[actor].wick * 0.05;
  return score;
}

/**
 * Return the index in actor's hand of the card the rival wants to play,
 * or null when ending the turn is best. Deterministic for a given state.
 */
export function chooseAction(state, actor = state.active) {
  if (state.winner || state.active !== actor) return null;
  let bestIndex = null;
  let bestScore = 0.000001; // never take a strictly harmful action
  for (const index of playableIndices(state, actor)) {
    const sim = cloneState(state);
    try {
      playCard(sim, actor, index);
    } catch {
      continue;
    }
    const score = scoreAfter(state, sim, actor);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }
  return bestIndex;
}

/**
 * Let `actor` play cards until no improving play exists, then end its turn.
 * If a lethal card ends the game, the turn is not ended. Returns state.
 */
export function runAiTurn(state, actor = state.active) {
  if (state.winner) return state;
  if (state.active !== actor) throw new Error("not_your_turn");
  for (let guard = 0; guard < 50; guard++) {
    if (state.winner) return state;
    const index = chooseAction(state, actor);
    if (index === null) break;
    playCard(state, actor, index);
  }
  if (!state.winner && state.active === actor) endTurn(state);
  return state;
}
