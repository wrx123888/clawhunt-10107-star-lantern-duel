// Node-only adapter for the real controller's event handlers. No browser or layout engine.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGame } from "../reference/js/core.js";
import { chooseAction } from "../reference/js/ai.js";

class Element extends EventTarget {
  constructor(tag) {
    super();
    this.tagName = tag;
    this.children = [];
    this.dataset = {};
    this.attrs = {};
    this.style = { setProperty() {} };
  }
  append(...items) { this.children.push(...items); }
  replaceChildren() { this.children = []; }
  setAttribute(name, value) { this.attrs[name] = value; }
  focus() {}
  showModal() { this.open = true; }
  close() { this.open = false; }
  click() { if (!this.disabled) this.dispatchEvent(new Event("click")); }
}
const html = readFileSync(new URL("../reference/index.html", import.meta.url), "utf8");
const ids = new Map([...html.matchAll(/<([a-z0-9]+)[^>]*?\sid="([^"]+)"/g)].map(m => [m[2], new Element(m[1])]));
const el = id => { assert.ok(ids.has(id), id); return ids.get(id); };
const doc = new EventTarget();
globalThis.document = Object.assign(doc, {
  body: new Element("body"), getElementById: el,
  createElement: tag => new Element(tag), createTextNode: text => text,
  querySelectorAll: () => [], querySelector: () => el("hand").children.find(c => !c.disabled),
});
const timers = new Map();
let serial = 0;
globalThis.window = {
  location: { search: "?seed=seed-1" },
  setTimeout(fn, delay) { timers.set(++serial, {fn, delay}); return serial; },
  clearTimeout(id) { timers.delete(id); },
};
function flush() {
  for (const [id, t] of [...timers]) {
    if (timers.delete(id)) t.fn();
  }
}
function key(key, repeat = false) {
  doc.dispatchEvent(Object.assign(new Event("keydown", {cancelable:true}), {key, repeat}));
}
await import("../reference/js/app.js");
const state = () => window.__starLantern.getState(); // Read snapshots only.
function start(seed) { el("seed-input").value = seed; el("new-game").click(); }

test("F10 R uses the active seed even when the input has unsubmitted changes", () => {
  start("seed-1");
  el("seed-input").value = "draft";
  key("r");
  assert.deepEqual(state(), createGame("seed-1"));
  assert.equal(el("seed-input").value, "seed-1");
});

test("F10/F11 held keys, rules modal and AI lock cannot spend a card or skip a turn", () => {
  start("seed-1");
  const initial = state();
  key("e", true);
  assert.deepEqual(state(), initial);
  el("rules-open").click();
  key("1"); key("e");
  assert.deepEqual(state(), initial);
  el("rules-dialog").close();
  key("e");
  const busy = state();
  assert.equal(busy.active, "rival");
  assert.ok(el("end-turn").disabled);
  key("1"); key("e");
  assert.deepEqual(state(), busy);
  assert.doesNotMatch(el("last-event").textContent, /「/);
  start("interrupt");
  flush();
  assert.deepEqual(state(), createGame("interrupt"));
});

test("F08/F10 light controller fixture reproduces both outcomes and rematch", () => {
  for (const [seed, winner] of [["seed-1", "you"], ["PIK10107", "rival"]]) {
    start(seed);
    const input = [];
    for (let n = 0; !state().winner && n < 120; n++) {
      const s = state();
      assert.equal(s.active, "you");
      const i = chooseAction(s);
      if (i === null) { key("e"); input.push("E"); flush(); }
      else {
        const button = el("hand").children[i];
        assert.equal(button.dataset.cardId, s.players.you.hand[i]);
        assert.equal(button.disabled, false);
        if (n % 2 && i < 10) key(String((i + 1) % 10)); else button.click();
        input.push(i + 1);
      }
    }
    assert.equal(state().winner, winner);
    assert.ok(el("result-dialog").open);
    assert.equal(el("result-stats").children.length, 6);
    assert.equal(el("result-title").textContent, winner === "you" ? "胜利" : "惜败");
    console.log(JSON.stringify({seed, winner, turn:state().turn, input}));
    el("rematch").click();
    assert.deepEqual(state(), createGame(seed));
    assert.equal(el("result-dialog").open, false);
  }
});
