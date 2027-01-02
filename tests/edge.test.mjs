import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGame, playCard, endTurn, isPlayable, cloneState,
  CARD_DEFS, DECK_IDS, playableIndices, other,
} from "../reference/js/core.js";
import { chooseAction, scoreAfter, runAiTurn } from "../reference/js/ai.js";

const input = (name) => readFileSync(new URL("../assets/input/" + name, import.meta.url), "utf8");

test("F02/F04 input sample and all six fields of every card match the engine", () => {
  assert.deepEqual(createGame(), JSON.parse(input("sample-state.json")));
  const lines = input("card-sheet.csv").trim().split(/\r?\n/).slice(1);
  assert.equal(lines.length, 10);
  for (const row of lines) {
    const [id, name, cost, kind, glyph, text] = row.split(",");
    const d = CARD_DEFS[id];
    assert.deepEqual([d.id, d.name, String(d.cost), d.kind, d.glyph, d.text], [id, name, cost, kind, glyph, text]);
  }
});

test("F09 one-ply choice never reads a deck, hidden hand, seed, discard order or log", () => {
  for (const actor of ["you", "rival"]) {
    const s = createGame("private-zones");
    if (actor === "rival") endTurn(s);
    // Controlled unit fixture. The draw and third-card bonus both need a blind draw.
    s.players[actor].hand = ["path_lamp", "star_spring", "spark_slash"];
    s.playedThisTurn = 2;
    const expected = chooseAction(s, actor);
    for (const [obj, props] of [[s, ["seed", "reshuffles", "log"]],
      [s.players[actor], ["deck", "discard"]], [s.players[other(actor)], ["deck", "discard", "hand"]]]) {
      for (const prop of props) Object.defineProperty(obj, prop, {
        get() { throw new Error("unexpected hidden read: " + prop); },
      });
    }
    assert.equal(chooseAction(s, actor), expected);
  }
});

test("F09 blinded scores select the same action as exhaustive one-ply scoring", () => {
  let decisions = 0;
  for (let n = 0; n < 24; n++) {
    const s = createGame("boundaries-" + n);
    while (!s.winner) {
      const actor = s.active;
      let best = null, high = 0.000001;
      for (const i of playableIndices(s)) {
        const after = cloneState(s);
        playCard(after, actor, i);
        const score = scoreAfter(s, after, actor);
        if (score > high) { best = i; high = score; }
      }
      assert.equal(chooseAction(s), best);
      if (best === null) endTurn(s); else playCard(s, actor, best);
      assert.ok(++decisions <= 24 * 24 * 50);
    }
  }
  assert.ok(decisions > 240);
});

test("F11 invalid indexes cannot masquerade as legal buttons or mutate state", () => {
  const s = createGame("index");
  const before = cloneState(s);
  for (const i of ["0", "length", "map", "a", -1, 0.5, 900, NaN, Infinity, null, {}, true]) {
    assert.equal(isPlayable(s, i), false, String(i));
    assert.throws(() => playCard(s, "you", i), /invalid_hand_index/);
    assert.deepEqual(s, before);
  }
});

test("F08 legal play reaches all four timeout outcomes, and the log identifies the deciding stat", () => {
  for (const [card, criterion, winner] of [
    ["spark_slash", "生命", "rival"], ["candle_guard", "护盾", "rival"],
    ["star_spring", "星印", "rival"], [null, "平局", "draw"],
  ]) {
    const s = createGame("turn-limit");
    for (let i = 1; i < 24; i++) endTurn(s);
    if (card) {
      const index = s.players.rival.hand.indexOf(card);
      assert.ok(index >= 0, card);
      playCard(s, "rival", index);
    }
    endTurn(s);
    assert.equal(s.turn, 24);
    assert.equal(s.endReason, "turn_cap");
    assert.equal(s.winner, winner);
    assert.equal(s.log.at(-1).kind, "timeout");
    assert.ok(s.log.at(-1).text.includes(criterion === "平局" ? criterion : criterion + "较高"));
    const snapshot = cloneState(s);
    assert.throws(() => playCard(s, "rival", 0), /game_over/);
    endTurn(s);
    runAiTurn(s);
    assert.deepEqual(s, snapshot);
  }
});

test("F05/F07 damage and shield have an upper bound, and KO suppresses the third-card bonus", () => {
  const s = createGame("caps");
  const me = s.players.you;
  me.hand = ["candle_guard", "path_lamp", "thousand_lanterns"];
  me.wick = 5;
  me.shield = 29;
  me.sigil = 9;
  playCard(s, "you", 0);
  assert.equal(me.shield, 30);
  playCard(s, "you", 0);
  playCard(s, "you", 0);
  assert.equal(s.winner, "you");
  assert.equal(s.comboTriggered, false);
  assert.equal(me.sigil, 0);
  assert.match(s.log.find((l) => l.kind === "damage").text, /造成 30 点伤害/);
});

test("Q03 each step preserves the multiset of 20 cards, including after a reshuffle", () => {
  const s = createGame("cycle-48");
  let seen = 0;
  while (!s.winner) {
    const actor = s.active, me = s.players[actor];
    // Restrict attacks to low damage to keep both players alive.
    const index = playableIndices(s).find(i => ["path_lamp", "candle_guard", "mirror_tide", "star_spring", "firefly_scout", "spark_slash"].includes(me.hand[i]));
    if (index === undefined) endTurn(s); else playCard(s, actor, index);
    for (const pl of Object.values(s.players)) {
      assert.deepEqual([...pl.deck, ...pl.hand, ...pl.discard].sort(), [...DECK_IDS].sort());
    }
    assert.ok(++seen < 200);
  }
  assert.equal(s.turn, 24);
  assert.ok(s.reshuffles.you + s.reshuffles.rival > 0, "fixture must actually reshuffle");
});
