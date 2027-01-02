/*
 * 星灯牌局 · PIK10107 — deterministic game core
 * No DOM, no timers, no external modules. Safe to import from Node and the browser.
 */

export const GAME_ID = "PIK10107";
export const GAME_VERSION = "1.0.0";
export const START_HP = 30;
export const TURN_CAP = 24;

export const PLAYER_META = Object.freeze({
  you: Object.freeze({ name: "织星", role: "守灯人" }),
  rival: Object.freeze({ name: "潮影", role: "对手" }),
});

export const CARD_DEFS = Object.freeze({
  spark_slash: Object.freeze({
    id: "spark_slash", name: "星屑斩", glyph: "✦", cost: 1, kind: "攻击",
    text: "造成 4 点伤害。",
  }),
  candle_guard: Object.freeze({
    id: "candle_guard", name: "烛鳞守", glyph: "盾", cost: 1, kind: "护盾",
    text: "获得 4 点护盾。",
  }),
  firefly_scout: Object.freeze({
    id: "firefly_scout", name: "萤巡", glyph: "萤", cost: 1, kind: "攻击 · 星印",
    text: "造成 3 点伤害，获得 1 枚星印。",
  }),
  path_lamp: Object.freeze({
    id: "path_lamp", name: "引灯", glyph: "引", cost: 0, kind: "技能",
    text: "抽 1 张牌。",
  }),
  twin_moon: Object.freeze({
    id: "twin_moon", name: "双月回响", glyph: "月", cost: 2, kind: "攻击",
    text: "造成 4 点伤害两次。",
  }),
  mirror_tide: Object.freeze({
    id: "mirror_tide", name: "镜潮护幕", glyph: "镜", cost: 2, kind: "护盾",
    text: "获得 8 点护盾。",
  }),
  star_spring: Object.freeze({
    id: "star_spring", name: "星泉", glyph: "泉", cost: 1, kind: "星印",
    text: "获得 2 枚星印。",
  }),
  ignite_sigil: Object.freeze({
    id: "ignite_sigil", name: "燃印", glyph: "燃", cost: 1, kind: "攻击 · 星印",
    text: "造成 3 点伤害。若星印≥2，消耗 2 枚星印并额外造成 6 点伤害。",
  }),
  long_night_lamp: Object.freeze({
    id: "long_night_lamp", name: "长夜灯", glyph: "夜", cost: 3, kind: "攻击 · 星印",
    text: "造成 9 点伤害。若星印≥1，消耗 1 枚星印并额外造成 4 点伤害。",
  }),
  thousand_lanterns: Object.freeze({
    id: "thousand_lanterns", name: "千灯终幕", glyph: "终", cost: 4, kind: "终结 · 星印",
    text: "消耗全部星印，造成 10 + 星印数×3 点伤害。",
  }),
});

/** The canonical deck recipe: two copies of each of the ten original cards. */
export const DECK_IDS = Object.freeze(Object.keys(CARD_DEFS).flatMap((id) => [id, id]));

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(items, seedText) {
  const arr = [...items];
  const rand = mulberry32(hashSeed(seedText));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function newPlayer() {
  return {
    hp: START_HP, maxHp: START_HP, shield: 0, sigil: 0,
    wick: 3, wickMax: 3, turns: 0, hand: [], deck: [], discard: [],
  };
}

export function addLog(state, actor, kind, text) {
  const entry = { seq: state.nextLogSeq++, turn: state.turn, actor, kind, text };
  state.log.push(entry);
  return entry;
}

export function other(actor) {
  return actor === "you" ? "rival" : "you";
}

export function actorName(actor) {
  if (actor === "you") return PLAYER_META.you.name;
  if (actor === "rival") return PLAYER_META.rival.name;
  return "牌局";
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function getCard(id) {
  const card = CARD_DEFS[id];
  if (!card) throw new Error(`unknown card: ${id}`);
  return card;
}

// One-ply choice sees the actor's hand and public combat values only.
const PREVIEW = Symbol("blind draw");

export function previewAction(state, actor, index) {
  const players = {};
  for (const side of [actor, other(actor)]) {
    const { hp, shield, wick, sigil } = state.players[side];
    players[side] = { hp, shield, wick, sigil };
  }
  players[actor].hand = state.players[actor].hand.slice();
  players[actor].discard = [];
  const result = {
    [PREVIEW]: true, players, log: [], nextLogSeq: 1,
    turn: state.turn, active: state.active, winner: state.winner,
    playedThisTurn: state.playedThisTurn, comboTriggered: state.comboTriggered,
  };
  playCard(result, actor, index);
  return result;
}

/**
 * Draw n cards for p (top of deck is the last element).
 * When the draw pile is empty, the discard pile is shuffled back with a
 * deterministic seed derived from the game seed and that side's shuffle count.
 */
function drawCards(state, p, n) {
  const pl = state.players[p];
  if (state[PREVIEW]) {
    // With 20 cards conserved, all cards outside the hand are drawable,
    // including the played card. Only hand size enters scoreAfter.
    const unknown = Array(Math.min(n, DECK_IDS.length - pl.hand.length)).fill(null);
    pl.hand.push(...unknown);
    return unknown;
  }
  const drawn = [];
  for (let i = 0; i < n; i++) {
    if (pl.deck.length === 0) {
      if (pl.discard.length === 0) {
        addLog(state, "system", "deck", `${actorName(p)} 的牌库与弃牌堆都已空，不能抽牌。`);
        break;
      }
      state.reshuffles[p] += 1;
      pl.deck = shuffled(pl.discard, `${state.seed}|reshuffle|${p}|${state.reshuffles[p]}`);
      pl.discard = [];
      addLog(state, "system", "shuffle", `${actorName(p)} 将弃牌堆洗回牌库（第 ${state.reshuffles[p]} 次）。`);
    }
    const id = pl.deck.pop();
    pl.hand.push(id);
    drawn.push(id);
  }
  if (drawn.length > 0) {
    addLog(state, p, "draw", `${actorName(p)} 抽到：${drawn.map((id) => `「${getCard(id).name}」`).join("、")}。`);
  }
  return drawn;
}

function beginTurn(state, p) {
  const pl = state.players[p];
  const hadShield = pl.shield;
  pl.shield = 0;
  pl.turns += 1;
  pl.wickMax = Math.min(5, 2 + pl.turns);
  pl.wick = pl.wickMax;
  state.playedThisTurn = 0;
  state.comboTriggered = false;
  const parts = [`第 ${state.turn} 回合 · ${actorName(p)} 的回合开始`, `灯芯 ${pl.wick}/${pl.wickMax}`];
  if (hadShield > 0) parts.push(`上回合剩余的 ${hadShield} 点护盾消退`);
  addLog(state, "system", "turn", `${parts.join("；")}。`);
  drawCards(state, p, 1);
}

export function createGame(seed = GAME_ID) {
  const cleanSeed = String(seed ?? "").trim().slice(0, 40) || GAME_ID;
  const state = {
    gameId: GAME_ID, version: GAME_VERSION, seed: cleanSeed,
    turn: 1, active: "you", winner: null, endReason: null,
    playedThisTurn: 0, comboTriggered: false,
    reshuffles: { you: 0, rival: 0 }, nextLogSeq: 1, log: [],
    players: { you: newPlayer(), rival: newPlayer() },
  };
  for (const p of ["you", "rival"]) {
    state.players[p].deck = shuffled(DECK_IDS, `${cleanSeed}|deck|${p}`);
    for (let i = 0; i < 4; i++) {
      state.players[p].hand.push(state.players[p].deck.pop());
    }
  }
  addLog(state, "system", "start", `牌局开始。种子：${cleanSeed}。你（织星）先手。`);
  beginTurn(state, "you");
  return state;
}

export function isPlayable(state, handIndex, actor = state.active) {
  if (state.winner || state.active !== actor) return false;
  if (!Number.isInteger(handIndex) || handIndex < 0 || handIndex >= state.players[actor].hand.length) return false;
  const id = state.players[actor].hand[handIndex];
  return Boolean(id) && getCard(id).cost <= state.players[actor].wick;
}

export function playableIndices(state, actor = state.active) {
  if (state.winner || state.active !== actor) return [];
  const out = [];
  state.players[actor].hand.forEach((_, i) => {
    if (isPlayable(state, i, actor)) out.push(i);
  });
  return out;
}

function dealDamage(state, actor, amount, source) {
  if (state.winner) return { amount: 0, absorbed: 0, hpLost: 0 };
  const foe = state.players[other(actor)];
  amount = Math.min(START_HP, amount);
  const absorbed = Math.min(foe.shield, amount);
  foe.shield -= absorbed;
  const hpLost = Math.min(foe.hp, amount - absorbed);
  foe.hp -= hpLost;
  addLog(state, actor, "damage",
    `${actorName(actor)} 的${source}造成 ${amount} 点伤害（护盾抵消 ${absorbed}，生命 -${hpLost}）。`);
  if (foe.hp === 0) {
    state.winner = actor;
    state.endReason = "ko";
    addLog(state, "system", "win", `${actorName(actor)} 的生命守卫成功，${actorName(other(actor))} 倒下了。${actorName(actor)} 获胜！`);
  }
  return { amount, absorbed, hpLost };
}

function gainShield(state, actor, amount, source) {
  amount = Math.min(START_HP - state.players[actor].shield, amount);
  state.players[actor].shield += amount;
  addLog(state, actor, "shield", `${actorName(actor)} 的${source}获得 ${amount} 点护盾（当前 ${state.players[actor].shield}）。`);
}

function gainSigil(state, actor, amount, source) {
  state.players[actor].sigil += amount;
  addLog(state, actor, "sigil", `${actorName(actor)} 的${source}获得 ${amount} 枚星印（当前 ${state.players[actor].sigil}）。`);
}

function resolveCard(state, actor, id) {
  const me = state.players[actor];
  switch (id) {
    case "spark_slash":
      dealDamage(state, actor, 4, "星屑斩"); break;
    case "candle_guard":
      gainShield(state, actor, 4, "烛鳞守"); break;
    case "firefly_scout":
      dealDamage(state, actor, 3, "萤巡");
      if (!state.winner) gainSigil(state, actor, 1, "萤巡"); break;
    case "path_lamp":
      drawCards(state, actor, 1); break;
    case "twin_moon":
      for (let i = 0; i < 2 && !state.winner; i++) dealDamage(state, actor, 4, "双月回响"); break;
    case "mirror_tide":
      gainShield(state, actor, 8, "镜潮护幕"); break;
    case "star_spring":
      gainSigil(state, actor, 2, "星泉"); break;
    case "ignite_sigil": {
      let amount = 3;
      if (me.sigil >= 2) {
        me.sigil -= 2;
        amount += 6;
        addLog(state, actor, "sigil", `${actorName(actor)} 消耗 2 枚星印，为燃印添火。`);
      }
      dealDamage(state, actor, amount, "燃印"); break;
    }
    case "long_night_lamp": {
      let amount = 9;
      if (me.sigil >= 1) {
        me.sigil -= 1;
        amount += 4;
        addLog(state, actor, "sigil", `${actorName(actor)} 消耗 1 枚星印，为长夜灯添火。`);
      }
      dealDamage(state, actor, amount, "长夜灯"); break;
    }
    case "thousand_lanterns": {
      const spent = me.sigil;
      me.sigil = 0;
      if (spent > 0) addLog(state, actor, "sigil", `${actorName(actor)} 烧尽 ${spent} 枚星印。`);
      dealDamage(state, actor, 10 + spent * 3, "千灯终幕"); break;
    }
    default:
      throw new Error(`unknown card: ${id}`);
  }
}

/**
 * Play the card at player's hand index. Throws an Error for illegal moves.
 * Mutates state and returns { id, name, cost, drawnByCombo }.
 */
export function playCard(state, actor, handIndex) {
  if (state.winner) throw new Error("game_over");
  if (state.active !== actor) throw new Error("not_your_turn");
  const me = state.players[actor];
  if (!Number.isInteger(handIndex) || handIndex < 0 || handIndex >= me.hand.length) throw new Error("invalid_hand_index");
  const id = me.hand[handIndex];
  const card = getCard(id);
  if (card.cost > me.wick) throw new Error("not_enough_wick");
  me.hand.splice(handIndex, 1);
  me.discard.push(id);
  me.wick -= card.cost;
  state.playedThisTurn += 1;
  addLog(state, actor, "play", `${actorName(actor)} 打出「${card.name}」（-${card.cost} 灯芯）。`);
  resolveCard(state, actor, id);
  let drawnByCombo = 0;
  if (!state.winner && state.playedThisTurn === 3 && !state.comboTriggered) {
    state.comboTriggered = true;
    const gained = Math.min(1, START_HP - me.shield);
    me.shield += gained;
    drawnByCombo = drawCards(state, actor, 1).length;
    addLog(state, actor, "combo", `${actorName(actor)} 触发「三灯和鸣」：获得 ${gained} 点护盾，抽 ${drawnByCombo} 张牌。`);
  }
  return { id, name: card.name, cost: card.cost, drawnByCombo };
}

function judgeByTimeout(state) {
  const a = state.players.you;
  const b = state.players.rival;
  let winner = "draw", reason = "双方势均力敌，平局";
  for (const [key, label] of [["hp", "生命"], ["shield", "护盾"], ["sigil", "星印"]]) {
    if (a[key] === b[key]) continue;
    winner = a[key] > b[key] ? "you" : "rival";
    reason = `${actorName(winner)}的${label}较高（织星 ${a[key]} / 潮影 ${b[key]}），${actorName(winner)}获胜`;
    break;
  }
  state.winner = winner;
  state.endReason = "turn_cap";
  const text = `达到 ${TURN_CAP} 回合上限，${reason}。`;
  addLog(state, "system", "timeout", text);
  return winner;
}

/** End the current actor's turn and begin the other side's turn. */
export function endTurn(state) {
  if (state.winner) return null;
  if (state.turn >= TURN_CAP) return judgeByTimeout(state);
  const from = state.active;
  state.turn += 1;
  state.active = other(from);
  beginTurn(state, state.active);
  return state.active;
}

export function describeWinner(state) {
  if (!state.winner) return "对局进行中";
  if (state.winner === "draw") return "平局";
  return `${actorName(state.winner)} 获胜`;
}
