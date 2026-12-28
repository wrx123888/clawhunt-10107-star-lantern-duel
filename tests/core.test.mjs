import test from "node:test";
import assert from "node:assert/strict";
import {
  CARD_DEFS, DECK_IDS, GAME_ID, GAME_VERSION, START_HP, TURN_CAP,
  PLAYER_META, createGame, playCard, endTurn, isPlayable, playableIndices,
  describeWinner, getCard, actorName,
} from "../reference/js/core.js";

function fresh(seed = "unit-seed") {
  return createGame(seed);
}

function onlyHand(state, actor, ids, wick = 20) {
  state.players[actor].hand = [...ids];
  state.players[actor].wick = wick;
  state.players[actor].wickMax = Math.max(state.players[actor].wickMax, wick);
}

test("metadata and the canonical 20-card deck recipe are exported", () => {
  assert.equal(GAME_ID, "PIK10107");
  assert.equal(GAME_VERSION, "1.0.0");
  assert.equal(START_HP, 30);
  assert.equal(TURN_CAP, 24);
  assert.equal(Object.keys(CARD_DEFS).length, 10);
  assert.equal(DECK_IDS.length, 20);
  for (const id of Object.keys(CARD_DEFS)) {
    assert.equal(DECK_IDS.filter((x) => x === id).length, 2);
    assert.equal(CARD_DEFS[id].id, id);
    assert.equal(typeof CARD_DEFS[id].name, "string");
    assert.equal(typeof CARD_DEFS[id].cost, "number");
    assert.equal(typeof CARD_DEFS[id].text, "string");
  }
  assert.equal(actorName("you"), PLAYER_META.you.name);
  assert.equal(actorName("rival"), PLAYER_META.rival.name);
  assert.equal(getCard("spark_slash").name, "星屑斩");
});

test("createGame is deterministic, starts with the player's turn, and deals five/ four cards", () => {
  const a = fresh("alpha");
  const b = fresh("alpha");
  assert.deepEqual(a, b);
  assert.equal(a.turn, 1);
  assert.equal(a.active, "you");
  assert.equal(a.winner, null);
  assert.equal(a.players.you.hand.length, 5);
  assert.equal(a.players.rival.hand.length, 4);
  assert.equal(a.players.you.deck.length + a.players.you.hand.length, 20);
  assert.equal(a.players.rival.deck.length + a.players.rival.hand.length, 20);
  assert.equal(a.players.you.wick, 3);
  assert.equal(a.players.you.wickMax, 3);
  assert.equal(a.players.you.turns, 1);
  assert.equal(a.players.rival.turns, 0);
  assert.equal(a.log[0].kind, "start");
  assert.ok(a.log.some((e) => e.kind === "turn"));
  assert.equal(a.log.at(-1).kind, "draw");
  assert.ok(a.log.every((e, i) => e.seq === i + 1));
  const hands = new Set(Array.from({ length: 12 }, (_, i) => JSON.stringify(fresh(`seed-${i}`).players.you.hand)));
  assert.ok(hands.size > 1, "different seeds should shuffle the opening hands differently");
  assert.equal(fresh("  alpha  ").players.you.hand.join(), a.players.you.hand.join());
  assert.equal(fresh("").seed, GAME_ID);
});

test("isPlayable and playableIndices enforce turn, game over, hand bounds and wick", () => {
  const s = fresh();
  const me = s.players.you;
  me.wick = 0;
  assert.equal(isPlayable(s, 0, "you"), false);
  assert.deepEqual(playableIndices(s, "you"), []);
  me.wick = 5;
  assert.equal(isPlayable(s, 0, "you"), true);
  assert.equal(isPlayable(s, 999, "you"), false);
  assert.equal(isPlayable(s, 0, "rival"), false);
  assert.deepEqual(playableIndices(s, "rival"), []);
  s.active = "rival";
  const rivalIds = ["spark_slash", "thousand_lanterns"];
  onlyHand(s, "rival", rivalIds, 4);
  assert.deepEqual(playableIndices(s, "rival"), [0, 1]);
  s.players.rival.wick = 3;
  assert.deepEqual(playableIndices(s, "rival"), [0]);
  s.winner = "you";
  assert.equal(isPlayable(s, 0, "rival"), false);
  assert.deepEqual(playableIndices(s, "rival"), []);
});

test("playCard rejects illegal moves without mutating the state", () => {
  const s = fresh();
  const before = JSON.stringify(s);
  assert.throws(() => playCard(s, "rival", 0), /not_your_turn/);
  assert.equal(JSON.stringify(s), before);
  assert.throws(() => playCard(s, "you", -1), /invalid_hand_index/);
  assert.throws(() => playCard(s, "you", 1.5), /invalid_hand_index/);
  assert.throws(() => playCard(s, "you", 99), /invalid_hand_index/);
  onlyHand(s, "you", ["thousand_lanterns"], 0);
  assert.throws(() => playCard(s, "you", 0), /not_enough_wick/);
  s.winner = "rival";
  assert.throws(() => playCard(s, "you", 0), /game_over/);
});

test("spark_slash deals 4, pays 1 wick, and respects shield", () => {
  const s = fresh();
  onlyHand(s, "you", ["spark_slash"], 3);
  s.players.rival.shield = 3;
  const result = playCard(s, "you", 0);
  assert.deepEqual(result, { id: "spark_slash", name: "星屑斩", cost: 1, drawnByCombo: 0 });
  assert.equal(s.players.rival.shield, 0);
  assert.equal(s.players.rival.hp, 29);
  assert.equal(s.players.you.wick, 2);
  assert.equal(s.players.you.discard.at(-1), "spark_slash");
  assert.equal(s.playedThisTurn, 1);
  assert.match(s.log.at(-1).text, /护盾抵消 3，生命 -1/);
});

test("candle_guard and mirror_tide grant shield; shield is zeroed at the owner's next turn start", () => {
  const s = fresh();
  onlyHand(s, "you", ["candle_guard", "mirror_tide"], 10);
  playCard(s, "you", 0);
  assert.equal(s.players.you.shield, 4);
  playCard(s, "you", 0);
  assert.equal(s.players.you.shield, 12);
  assert.equal(s.players.you.wick, 7);
  endTurn(s);
  assert.equal(s.active, "rival");
  assert.equal(s.players.you.shield, 12);
  endTurn(s);
  assert.equal(s.active, "you");
  assert.equal(s.players.you.shield, 0, "shield should expire at the start of its owner's next turn");
});

test("firefly_scout, star_spring and the two conditional sigil attacks follow their text", () => {
  const s = fresh();
  onlyHand(s, "you", ["firefly_scout", "star_spring", "ignite_sigil", "long_night_lamp"], 20);
  s.players.rival.hp = 40;
  playCard(s, "you", 0);
  assert.equal(s.players.you.sigil, 1);
  assert.equal(s.players.rival.hp, 37);
  playCard(s, "you", 0);
  assert.equal(s.players.you.sigil, 3);
  playCard(s, "you", 0);
  assert.equal(s.players.you.sigil, 1, "ignite consumes 2 of 3 sigils");
  assert.equal(s.players.rival.hp, 28, "3 of 3 sigils before ignite -> 9 damage");
  playCard(s, "you", 0);
  assert.equal(s.players.you.sigil, 0);
  assert.equal(s.players.rival.hp, 15, "one sigil converts long night lamp from 9 to 13");
});

test("ignite and long_night only consume sigils when their condition is met", () => {
  const a = fresh();
  onlyHand(a, "you", ["ignite_sigil"], 2);
  a.players.you.sigil = 1;
  playCard(a, "you", 0);
  assert.equal(a.players.you.sigil, 1);
  assert.equal(a.players.rival.hp, 27);
  const b = fresh();
  onlyHand(b, "you", ["ignite_sigil"], 2);
  b.players.you.sigil = 2;
  playCard(b, "you", 0);
  assert.equal(b.players.you.sigil, 0);
  assert.equal(b.players.rival.hp, 21);
  const c = fresh();
  onlyHand(c, "you", ["long_night_lamp"], 3);
  c.players.rival.hp = 40;
  playCard(c, "you", 0);
  assert.equal(c.players.you.sigil, 0);
  assert.equal(c.players.rival.hp, 31);
});

test("thousand_lanterns spends every sigil and scales damage", () => {
  for (const [sigils, expected] of [[0, 10], [3, 19], [5, 25]]) {
    const s = fresh();
    onlyHand(s, "you", ["thousand_lanterns"], 4);
    s.players.rival.hp = 30;
    s.players.you.sigil = sigils;
    playCard(s, "you", 0);
    assert.equal(s.players.you.sigil, 0);
    assert.equal(s.players.rival.hp, 30 - expected);
  }
});

test("twin_moon hits twice, stops after a KO, and does not overshoot damage", () => {
  const s = fresh();
  onlyHand(s, "you", ["twin_moon"], 2);
  s.players.rival.shield = 1;
  s.players.rival.hp = 30;
  playCard(s, "you", 0);
  assert.equal(s.players.rival.shield, 0);
  assert.equal(s.players.rival.hp, 23, "8 damage through 1 shield");
  const lethal = fresh();
  onlyHand(lethal, "you", ["twin_moon"], 2);
  lethal.players.rival.hp = 3;
  const r = playCard(lethal, "you", 0);
  assert.equal(r.name, "双月回响");
  assert.equal(lethal.winner, "you");
  assert.equal(lethal.endReason, "ko");
  assert.equal(lethal.players.rival.hp, 0);
  const damageEvents = lethal.log.filter((e) => e.kind === "damage");
  assert.equal(damageEvents.length, 1, "second strike should not be logged after the opponent is already at 0");
});

test("path_lamp draws from the deck and the third card of a turn triggers the lantern combo once", () => {
  const s = fresh();
  s.players.you.deck = ["candle_guard", "spark_slash"];
  onlyHand(s, "you", ["path_lamp"], 3);
  const first = playCard(s, "you", 0);
  assert.equal(first.drawnByCombo, 0);
  assert.deepEqual(s.players.you.hand, ["spark_slash"]);
  assert.equal(s.players.you.deck.length, 1);

  const c = fresh();
  onlyHand(c, "you", ["star_spring", "star_spring", "star_spring", "spark_slash"], 30);
  c.players.you.deck = ["candle_guard", "path_lamp"];
  c.players.you.shield = 0;
  c.playedThisTurn = 0;
  assert.equal(playCard(c, "you", 0).drawnByCombo, 0);
  assert.equal(playCard(c, "you", 0).drawnByCombo, 0);
  assert.equal(c.players.you.shield, 0);
  const combo = playCard(c, "you", 0);
  assert.equal(combo.drawnByCombo, 1);
  assert.equal(c.comboTriggered, true);
  assert.equal(c.players.you.shield, 1);
  assert.deepEqual(c.players.you.hand, ["spark_slash", "path_lamp"]);
  const before = c.players.you.shield;
  playCard(c, "you", 0);
  assert.equal(c.players.you.shield, before, "only the third card triggers the combo");
  assert.equal(c.playedThisTurn, 4);
  assert.equal(c.log.filter((e) => e.kind === "combo").length, 1);
});

test("turn progression raises wick cap 3 -> 4 -> 5, redraws one, and alternates active players", () => {
  const s = fresh();
  const rivalHand = s.players.rival.hand.length;
  endTurn(s);
  assert.equal(s.active, "rival");
  assert.equal(s.turn, 2);
  assert.equal(s.players.rival.turns, 1);
  assert.equal(s.players.rival.wickMax, 3);
  assert.equal(s.players.rival.hand.length, rivalHand + 1);
  assert.equal(s.players.you.wick, 3, "wick is per turn; the old side does not refill during the opponent's turn");
  endTurn(s);
  assert.equal(s.active, "you");
  assert.equal(s.turn, 3);
  assert.equal(s.players.you.wickMax, 4);
  assert.equal(s.players.you.wick, 4);
  assert.equal(s.players.you.turns, 2);
  endTurn(s);
  endTurn(s);
  assert.equal(s.turn, 5);
  assert.equal(s.players.you.wickMax, 5);
  assert.equal(s.players.you.wick, 5);
  for (let i = 0; i < 6; i++) endTurn(s);
  assert.equal(s.players.you.wickMax, 5, "wick cap should never exceed 5");
});

test("endTurn resolves the turn cap by hp, then shield, then sigil, then draw", () => {
  const cases = [
    ["hp", (p) => { p.you.hp = 29; p.rival.hp = 28; }, "you"],
    ["hp-lose", (p) => { p.you.hp = 26; p.rival.hp = 28; }, "rival"],
    ["shield", (p) => { p.you.hp = 30; p.rival.hp = 30; p.you.shield = 1; p.rival.shield = 0; }, "you"],
    ["sigil", (p) => { p.you.hp = 30; p.rival.hp = 30; p.you.shield = 0; p.rival.shield = 0; p.you.sigil = 2; p.rival.sigil = 1; }, "you"],
    ["draw", (p) => { p.you.hp = 30; p.rival.hp = 30; p.you.shield = 0; p.rival.shield = 0; p.you.sigil = 0; p.rival.sigil = 0; }, "draw"],
  ];
  for (const [label, mutate, expected] of cases) {
    const s = fresh(`cap-${label}`);
    s.turn = TURN_CAP;
    mutate(s.players);
    const activeBefore = s.active;
    const result = endTurn(s);
    assert.equal(result, expected, label);
    assert.equal(s.winner, expected, label);
    assert.equal(s.endReason, "turn_cap", label);
    assert.equal(s.active, activeBefore, label);
    assert.equal(s.turn, TURN_CAP, label);
    assert.equal(describeWinner(s), expected === "draw" ? "平局" : expected === "you" ? "织星 获胜" : "潮影 获胜");
  }
});

test("ending a won game is a no-op and describeWinner reports ongoing games", () => {
  const s = fresh();
  assert.equal(describeWinner(s), "对局进行中");
  s.winner = "rival";
  s.endReason = "ko";
  assert.equal(endTurn(s), null);
  assert.equal(s.turn, 1);
  assert.equal(describeWinner(s), "潮影 获胜");
});

test("deck reshuffles deterministically when exhausted and conserves all 20 cards per player", () => {
  const a = fresh("reshuffle-check");
  const b = fresh("reshuffle-check");
  for (const s of [a, b]) {
    s.players.you.deck = [];
    s.players.you.discard = ["spark_slash", "candle_guard"];
    s.players.you.hand = ["path_lamp"];
    s.players.you.wick = 3;
    playCard(s, "you", 0);
  }
  assert.equal(a.reshuffles.you, 1);
  assert.equal(a.players.you.hand.length, 1);
  assert.deepEqual(a, b);
});
