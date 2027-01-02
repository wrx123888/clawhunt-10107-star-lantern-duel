import {
  CARD_DEFS, DECK_IDS, GAME_ID, START_HP,
  createGame, playCard, endTurn, playableIndices,
} from "./core.js";
import { runAiTurn } from "./ai.js";

const $ = (id) => document.getElementById(id);
const AI_THINK_MS = 650;
let state = null;
let busy = false;
let aiTimer = null;

function announce(text) {
  const node = $("announce");
  node.textContent = "";
  window.setTimeout(() => { node.textContent = text; }, 25);
}

function cardLabel(def, index) {
  const key = index < 10 ? `[${(index + 1) % 10}] ` : "";
  return `${key}${def.name}，费用 ${def.cost} 灯芯。${def.text}`;
}

function renderRulesCards() {
  const host = $("rules-cards");
  host.replaceChildren();
  for (const id of new Set(DECK_IDS)) {
    const d = CARD_DEFS[id];
    const p = document.createElement("p");
    p.className = "rule-card-line";
    const b = document.createElement("b");
    b.textContent = `${d.cost} 灯芯 · ${d.name}`;
    p.append(b, document.createTextNode(` — ${d.text}`));
    host.append(p);
  }
}

function setMeter(player, prefix) {
  const pl = state.players[player];
  $(`${prefix}-hp`).textContent = String(pl.hp);
  $(`${prefix}-hp-bar`).style.width = `${Math.max(0, (pl.hp / START_HP) * 100)}%`;
  const track = $(`${prefix}-hp-track`);
  track.setAttribute("aria-valuemax", String(START_HP));
  track.setAttribute("aria-valuenow", String(pl.hp));
  $(`${prefix}-shield`).textContent = String(pl.shield);
  $(`${prefix}-sigil`).textContent = String(pl.sigil);
  $(`${prefix}-wick`).textContent = `${pl.wick} / ${pl.wickMax}`;
  $(`${prefix}-deck`).textContent = String(pl.deck.length);
  $(`${prefix}-discard`).textContent = String(pl.discard.length);
}

function visibleEvent(entry) {
  // An individual draw event here always represents one card.
  if (entry.actor === "rival" && entry.kind === "draw") return "潮影抽了一张牌。";
  return entry.text;
}

function renderLog() {
  const list = $("log-list");
  list.replaceChildren();
  const entries = state.log.slice(-50);
  entries.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "log-item";
    li.dataset.actor = entry.actor;
    li.dataset.kind = entry.kind;
    li.textContent = visibleEvent(entry);
    list.append(li);
  });
  $("log-count").textContent = `${state.log.length} 条`;
  list.scrollTop = list.scrollHeight;
}

function renderHand() {
  const me = state.players.you;
  const hand = $("hand");
  hand.replaceChildren();
  $("hand-count").textContent = `（${me.hand.length} 张）`;
  if (me.hand.length === 0) {
    const empty = document.createElement("p");
    empty.className = "hand-empty";
    empty.textContent = "手牌已空。结束回合，等潮影行动后抽一张新牌。";
    hand.append(empty);
    return [];
  }
  const cards = [];
  me.hand.forEach((id, index) => {
    const def = CARD_DEFS[id];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card";
    btn.dataset.kind = def.kind;
    btn.dataset.index = String(index);
    btn.dataset.cardId = id;
    btn.disabled = busy || Boolean(state.winner) || state.active !== "you" || def.cost > me.wick;
    btn.setAttribute("aria-label", cardLabel(def, index));
    if (index < 10) btn.setAttribute("aria-keyshortcuts", index === 9 ? "0" : String(index + 1));

    const cost = document.createElement("span");
    cost.className = "card-cost";
    cost.textContent = String(def.cost);
    cost.setAttribute("aria-hidden", "true");
    const glyph = document.createElement("span");
    glyph.className = "card-glyph";
    glyph.textContent = def.glyph;
    glyph.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "card-name";
    name.textContent = def.name;
    const kind = document.createElement("span");
    kind.className = "card-kind";
    kind.textContent = def.kind;
    const text = document.createElement("span");
    text.className = "card-text";
    text.textContent = def.text;
    btn.append(cost, glyph, name, kind, text);
    btn.addEventListener("click", () => onPlay(index));
    hand.append(btn);
    cards.push(btn);
  });
  return cards;
}

function render() {
  setMeter("rival", "rival");
  setMeter("you", "your");
  const r = state.players.rival;
  const rivalHand = $("rival-hand");
  rivalHand.replaceChildren();
  r.hand.forEach((_, i) => {
    const b = document.createElement("span");
    b.className = "card-back";
    b.style.setProperty("--tilt", `${((i * 7) % 9) - 4}deg`);
    b.setAttribute("aria-hidden", "true");
    rivalHand.append(b);
  });
  $("rival-hand-count").textContent = `${r.hand.length} 张`;

  if (state.winner === "you") {
    $("turn-number").textContent = `对局结束 · 第 ${state.turn} 回合`;
    $("turn-title").textContent = "你赢了";
    $("turn-sub").textContent = "潮影的灯焰熄灭。可以留在牌桌复盘，或同种子再来一局。";
  } else if (state.winner === "rival") {
    $("turn-number").textContent = `对局结束 · 第 ${state.turn} 回合`;
    $("turn-title").textContent = "潮影获胜";
    $("turn-sub").textContent = "潮影的灯焰更亮。看看日志，同种子再战一局。";
  } else if (state.winner === "draw") {
    $("turn-number").textContent = `对局结束 · 第 ${state.turn} 回合`;
    $("turn-title").textContent = "平局";
    $("turn-sub").textContent = "双方势均力敌。";
  } else if (state.active === "rival") {
    $("turn-number").textContent = `第 ${state.turn} 回合 · 潮影行动`;
    $("turn-title").textContent = "潮影正在推演…";
    $("turn-sub").textContent = "潮影正在选择手牌，出牌后可在战报查看。";
  } else {
    $("turn-number").textContent = `第 ${state.turn} 回合 · 你的行动`;
    $("turn-title").textContent = "轮到你出牌";
    $("turn-sub").textContent = state.playedThisTurn === 2
      ? "再打 1 张牌，若对局仍在继续，将触发「三灯和鸣」。"
      : "选择一张灯芯足够的牌；护盾能吸收伤害，星印能强化攻击。";
  }
  if (state.endReason === "turn_cap") $("turn-sub").textContent = state.log.at(-1).text;
  $("last-event").textContent = state.log.length ? visibleEvent(state.log.at(-1)) : "牌局准备就绪。";

  renderLog();
  const cards = renderHand();
  $("end-turn").disabled = busy || Boolean(state.winner) || state.active !== "you";
  $("end-turn").textContent = busy ? "潮影行动中…" : "结束回合";
  const note = $("hand-note");
  if (state.winner) {
    note.textContent = "牌局已结束。点击「新开牌局」或按 R 可以重新开始。";
  } else if (state.active !== "you") {
    note.textContent = "潮影正在选择牌；请等待它完成行动。";
  } else if (!cards.some((c) => !c.disabled)) {
    note.textContent = "当前没有灯芯足够的牌。点击「结束回合」或按 E。";
  } else {
    note.textContent = "灯芯不足的牌会变暗；先出低费牌，留意第三张牌触发「三灯和鸣」。";
  }
  document.body.dataset.turn = state.active;
}

function showResult() {
  if (!state.winner) return;
  const you = state.players.you;
  const rival = state.players.rival;
  const win = state.winner === "you";
  $("result-kicker").textContent = win ? "STAGE CLEAR · VICTORY" : state.winner === "draw" ? "EVEN LIGHT · DRAW" : "LIGHT EXTINGUISHED · DEFEAT";
  $("result-title").textContent = win ? "胜利" : state.winner === "draw" ? "平局" : "惜败";
  $("result-text").textContent = state.endReason === "turn_cap" ? state.log.at(-1).text : win
    ? `第 ${state.turn} 回合，潮影的灯焰熄灭。你把星灯留在了潮汐回廊。`
    : state.winner === "draw"
      ? `第 ${state.turn} 回合结束，两盏星灯同样明亮。`
      : `第 ${state.turn} 回合，织星的灯焰熄灭。再看一眼日志，同种子再战。`;
  const stats = [
    ["历时回合", state.turn],
    ["你 / 潮影 生命", `${you.hp} / ${rival.hp}`],
    ["你 / 潮影 星印", `${you.sigil} / ${rival.sigil}`],
    ["你 / 潮影 护盾", `${you.shield} / ${rival.shield}`],
    ["牌局种子", state.seed],
    ["结束原因", state.endReason === "ko" ? "击破" : "回合上限"],
  ];
  const dl = $("result-stats");
  dl.replaceChildren();
  stats.forEach(([label, value]) => {
    const wrap = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = String(value);
    wrap.append(dt, dd);
    dl.append(wrap);
  });
  if (!$("result-dialog").open) $("result-dialog").showModal();
  announce($("result-text").textContent);
}

function onPlay(index) {
  if (busy || !state || state.winner || state.active !== "you") return;
  try {
    const result = playCard(state, "you", index);
    announce(`你打出${result.name}。${state.log[state.log.length - 1].text}`);
  } catch (err) {
    announce("这张牌现在不能打出。");
    return;
  }
  render();
  if (state.winner) {
    showResult();
    return;
  }
  const next = document.querySelector("#hand .card:not(:disabled)") || $("end-turn");
  if (next) next.focus({ preventScroll: true });
}

function onEndTurn() {
  if (busy || !state || state.winner || state.active !== "you") return;
  busy = true;
  endTurn(state);
  announce("你结束了回合。潮影正在行动。");
  render();
  if (state.winner) {
    busy = false;
    render();
    showResult();
    return;
  }
  const thisTurnState = state;
  aiTimer = window.setTimeout(() => {
    aiTimer = null;
    if (state !== thisTurnState) return;
    runAiTurn(state, "rival");
    busy = false;
    render();
    if (state.winner) {
      showResult();
    } else {
      announce("潮影结束了回合。轮到你了。");
      $("end-turn").focus({ preventScroll: true });
    }
  }, AI_THINK_MS);
}

function startGame(seed) {
  if (aiTimer !== null) {
    window.clearTimeout(aiTimer);
    aiTimer = null;
  }
  const chosen = String(seed ?? "").trim().slice(0, 40) || GAME_ID;
  $("seed-input").value = chosen;
  state = createGame(chosen);
  busy = false;
  if ($("result-dialog").open) $("result-dialog").close();
  render();
  announce(`新牌局开始，种子 ${chosen}。你的回合。`);
}

function newFromInput() {
  startGame($("seed-input").value);
}

function bind() {
  $("new-game").addEventListener("click", newFromInput);
  $("rematch").addEventListener("click", () => startGame(state.seed));
  $("end-turn").addEventListener("click", onEndTurn);
  $("rules-open").addEventListener("click", () => {
    if (!$("rules-dialog").open) $("rules-dialog").showModal();
  });
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dialog = $(btn.dataset.close);
      if (dialog?.open) dialog.close();
    });
  });
  $("rules-dialog").addEventListener("click", (e) => {
    if (e.target === $("rules-dialog")) $("rules-dialog").close();
  });
  $("result-dialog").addEventListener("click", (e) => {
    if (e.target === $("result-dialog")) $("result-dialog").close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if ($("rules-dialog").open || $("result-dialog").open) return;
    const key = e.key.toLowerCase();
    if (key === "e") { e.preventDefault(); onEndTurn(); return; }
    if (key === "r") { e.preventDefault(); startGame(state.seed); return; }
    if (/^[0-9]$/.test(key)) {
      const index = key === "0" ? 9 : Number(key) - 1;
      if (index < state.players.you.hand.length) {
        e.preventDefault();
        onPlay(index);
      }
    }
  });
}

renderRulesCards();
bind();
const urlSeed = new URLSearchParams(window.location.search).get("seed");
startGame(urlSeed || GAME_ID);
window.__starLantern = {
  getState: () => JSON.parse(JSON.stringify(state)),
  playIndex: (index) => onPlay(index),
  endTurn: () => onEndTurn(),
  newGame: (seed) => startGame(seed),
  isBusy: () => busy,
  aiThinkMs: AI_THINK_MS,
};
