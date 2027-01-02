// Replay fixed player input with the production engine. No DOM, browser or packages.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createGame, playCard, endTurn, cloneState} from "../reference/js/core.js";
import {chooseAction, runAiTurn} from "../reference/js/ai.js";

const cases = [
  {seed: "seed-1", winner: "you", turn: 5, input: [2, "E", 1, "E", 3, 1]},
  {seed: "PIK10107", winner: "rival", turn: 10,
   input: [1, 1, "E", 3, 4, "E", 4, 1, 3, 1, "E", 1, 1, "E", 1, 1, "E"]},
];

function snapshot(s) {
  const visible = ({hp, shield, sigil, wick}) => ({hp, shield, sigil, wick});
  return {turn: s.turn, active: s.active, you: visible(s.players.you),
          rival: visible(s.players.rival), winner: s.winner, endReason: s.endReason};
}

function replay({seed, winner, turn, input}) {
  const s = createGame(seed);
  const opening = snapshot(s);
  const steps = [];
  for (const key of input) {
    assert.equal(s.winner, null, "unused input after match end");
    assert.equal(s.active, "you");
    const step = {step: steps.length + 1, turn: s.turn, key, hand: [...s.players.you.hand]};
    if (key === "E") {
      endTurn(s);
      step.reply = [];
      if (!s.winner) {
        // Compare the shipped AI turn with an explicit trace of the same public policy.
        const audit = cloneState(s);
        runAiTurn(s, "rival");
        while (!audit.winner && audit.active === "rival") {
          assert.ok(step.reply.length < 50, "unexpected AI loop");
          const pos = chooseAction(audit, "rival");
          if (pos === null) endTurn(audit);
          else step.reply.push(playCard(audit, "rival", pos).id);
        }
        assert.deepEqual(s, audit, "AI trace diverged from runAiTurn");
      }
    } else {
      assert.ok(Number.isInteger(key) && key > 0 && key <= step.hand.length);
      const play = playCard(s, "you", key - 1);
      assert.equal(play.id, step.hand[key - 1]);
      step.play = {id: play.id, name: play.name, cost: play.cost};
    }
    steps.push({...step, after: snapshot(s)});
  }
  assert.equal(s.winner, winner);
  assert.equal(s.turn, turn);
  assert.equal(s.endReason, "ko");
  return {seed, input, opening, steps, final: snapshot(s)};
}

const dir = new URL("../docs/raw/recheck-20270102/", import.meta.url);
const read = path => readFileSync(new URL(path, dir), "utf8");
for (const node of ["node22", "node26"]) {
  const records = read(node + "/tests.tap").split(/\r?\n/)
    .filter(line => line.startsWith('# {"seed":')).map(line => JSON.parse(line.slice(2)));
  assert.deepEqual(records, cases, node + " controller input disagrees with fixed sequences");
}
const results = cases.map(replay);
if (process.argv[2] === "--json") {
  process.stdout.write(JSON.stringify(results, null, 2) + "\n");
} else {
  assert.equal(process.argv.length, 2, "usage: node tools/replay_rounds.mjs [--json]");
  assert.deepEqual(results, JSON.parse(read("rounds.json")), "archived step mismatch");
  for (const {seed, input, final: f} of results) {
    console.log(JSON.stringify({seed, input, winner: f.winner, turn: f.turn,
                                hp: [f.you.hp, f.rival.hp], endReason: f.endReason}));
  }
  console.log("PASS: 2 complete matches, " + results.reduce((n, x) => n + x.steps.length, 0)
              + " inputs, both controller records and all archived steps match");
}
