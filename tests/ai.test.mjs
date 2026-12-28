import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame, playCard, playableIndices, cloneState, TURN_CAP,
} from "../reference/js/core.js";
import { scoreAfter, chooseAction, runAiTurn } from "../reference/js/ai.js";

function finishWithAi(seed, maxRounds = 60) {
  const state = createGame(seed);
  let guard = 0;
  while (!state.winner && guard++ < maxRounds) runAiTurn(state, state.active);
  return state;
}

test("AI uses only legal moves and returns null without a legal/turn state", () => {
  const s = createGame("legal-ai");
  assert.equal(chooseAction(s, "rival"), null, "not its turn");
  const attacker = createGame("legal-ai-2");
  attacker.players.you.wick = 0;
  attacker.players.you.hand = ["spark_slash", "twin_moon"];
  assert.equal(chooseAction(attacker, "you"), null, "no affordable card should mean end turn");
  attacker.players.you.wick = 5;
  const saw = new Set();
  for (let i = 0; i < 12 && !attacker.winner; i++) {
    const actor = attacker.active;
    const legal = playableIndices(attacker, actor);
    const chosen = chooseAction(attacker, actor);
    if (chosen !== null) {
      saw.add(chosen);
      assert.ok(legal.includes(chosen));
      assert.doesNotThrow(() => playCard(attacker, actor, chosen));
    } else {
      runAiTurn(attacker, actor);
    }
  }
  assert.ok(saw.size >= 1);
});

test("chooseAction maximizes one-ply score and breaks ties by lowest hand index", () => {
  const s = createGame("score-check");
  s.active = "you";
  s.players.you.wick = 5;
  const scores = playableIndices(s, "you").map((i) => {
    const after = cloneState(s);
    playCard(after, "you", i);
    return [i, scoreAfter(s, after, "you")];
  });
  scores.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  assert.equal(chooseAction(s, "you"), scores[0][0]);
  const tie = createGame("tie-check");
  tie.active = "you";
  tie.players.you.hand = ["spark_slash", "spark_slash"];
  tie.players.you.wick = 5;
  assert.equal(chooseAction(tie, "you"), 0);
});

test("scoreAfter prefers its own win, rejects a loss, and avoids a draw", () => {
  const s = createGame("terminal-scores");
  const won = cloneState(s); won.winner = "you"; won.turn = 5;
  const lost = cloneState(s); lost.winner = "rival";
  const draw = cloneState(s); draw.winner = "draw";
  assert.ok(scoreAfter(s, won, "you") > 100000);
  assert.ok(scoreAfter(s, lost, "you") < -100000);
  assert.ok(scoreAfter(s, draw, "you") < 0);
  assert.ok(scoreAfter(s, won, "you") > scoreAfter(s, draw, "you"));
});

test("AI takes a lethal play and leaves the active side/winner consistent", () => {
  const s = createGame("lethal-check");
  s.active = "you";
  s.players.you.wick = 1;
  s.players.you.hand = ["spark_slash"];
  s.players.rival.hp = 4;
  s.players.rival.shield = 0;
  runAiTurn(s, "you");
  assert.equal(s.winner, "you");
  assert.equal(s.endReason, "ko");
  assert.equal(s.active, "you");
  assert.equal(s.players.rival.hp, 0);
  assert.equal(s.playedThisTurn, 1);
});

test("runAiTurn throws if asked to move on the wrong turn", () => {
  const s = createGame("wrong-turn");
  assert.throws(() => runAiTurn(s, "rival"), /not_your_turn/);
});

test("AI-vs-AI games are deterministic per seed, varied across seeds, and respect invariants", () => {
  const outcomes = new Set();
  let variedStates = new Set();
  for (let n = 1; n <= 24; n++) {
    const seed = `invariant-${n}`;
    const a = finishWithAi(seed);
    const b = finishWithAi(seed);
    assert.deepEqual(a, b, "same seed must reproduce the exact game");
    assert.ok(a.winner === "you" || a.winner === "rival" || a.winner === "draw");
    outcomes.add(a.winner);
    variedStates.add(`${a.winner}-${a.turn}`);
    assert.ok(a.turn >= 1 && a.turn <= TURN_CAP);
    assert.ok(a.log.every((e, i) => e.seq === i + 1));
    for (const p of ["you", "rival"]) {
      const pl = a.players[p];
      assert.equal(pl.hand.length + pl.deck.length + pl.discard.length, 20, `card conservation ${seed}/${p}`);
      assert.ok(pl.hp >= 0 && pl.hp <= 30);
      assert.ok(pl.shield >= 0 && pl.sigil >= 0);
      assert.ok(pl.wick >= 0 && pl.wick <= pl.wickMax && pl.wickMax <= 5);
    }
  }
  assert.ok(outcomes.size >= 2, `expected more than one possible outcome, got ${[...outcomes]}`);
  assert.ok(variedStates.size >= 3, "expected varied game lengths/outcomes across seeds");
});

test("simulated AI games terminate before the guard limit across 120 seeds", () => {
  for (let n = 1; n <= 120; n++) {
    const s = finishWithAi(`termination-${n}`, 80);
    assert.ok(s.winner, `seed did not terminate: ${n}`);
  }
});
