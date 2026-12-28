# 牌堆、状态与不变量（输入说明）

## 牌堆

- 10 种牌，每种 **2** 张，共 **20** 张。配方：`spark_slash`, `candle_guard`, `firefly_scout`,
  `path_lamp`, `twin_moon`, `mirror_tide`, `star_spring`, `ignite_sigil`, `long_night_lamp`,
  `thousand_lanterns`，各 2。
- 玩家 `you` 先手；`createGame(seed)` 分别用种子派生 `you` / `rival` 的确定性洗牌；
  双方各抽 4，随后 `you` 的首回合开始再抽 1（起手 5），`rival` 起手 4。
- 每个自己回合开始：`shield=0`（上一回合的剩余护盾消退）→ `turns += 1` →
  `wickMax=min(5,2+turns)` → `wick=wickMax` → 抽 1。
  因此 first 的 `turns=1, wickMax=3`；下一轮 4；第三次起 5。
- 抽牌时若牌库空：把弃牌堆按 `seed|reshuffle|玩家|第几次` 确定性洗回；弃牌堆空则无法再抽。

## 回合与判定顺序

1. 玩家只能在自己的 `active` 回合且 `winner === null` 时出牌（handIndex 必须是手中牌；`cost <= wick`）。
2. 扣灯芯 → 手牌移除 → 加入弃牌 → 结算牌面 → 若对手 HP 变为 0，立即 `winner=当前玩家, endReason='ko'`；
   不再判 combo，不再允许出牌。
3. 一张牌完整结算后（且未结束），若本回合这是第 3 张牌且还没触发过 combo：
   获得 1 点护盾 + 抽 1 张；`comboTriggered=true`。第 4 张及以后不触发。
4. 主动 `endTurn`（或 AI 选择停止）→ 若 `turn >= 24`：按 HP → 护盾 → 星印比，相等则 `draw`，
   `endReason='turn_cap'`，`turn` 不变、`active` 不变；否则 `turn += 1`，`active` 换边，启动对方回合。

## 数据字段（`reference/json` 的 ESM 导出）

`createGame(seed)` 返回一个可变 JSON 对象（没有函数/类实例，可 `JSON.stringify`）：

```json
{
  "gameId": "PIK10107", "version": "1.0.0", "seed": "PIK10107",
  "turn": 1, "active": "you", "winner": null, "endReason": null,
  "playedThisTurn": 0, "comboTriggered": false,
  "reshuffles": {"you": 0, "rival": 0}, "nextLogSeq": 1, "log": [],
  "players": {
    "you": {"hp":30,"maxHp":30,"shield":0,"sigil":0,"wick":3,"wickMax":3,"turns":1,"hand":[],"deck":[],"discard":[]},
    "rival": {"hp":30,"maxHp":30,"shield":0,"sigil":0,"wick":3,"wickMax":3,"turns":0,"hand":[],"deck":[],"discard":[]}
  }
}
```

完整样例见 `sample-state.json`。日志条目：`{seq, turn, actor, kind, text}`；kind ∈
`start|turn|draw|play|damage|shield|sigil|combo|win|timeout|shuffle|deck`。

## 不变量 / 验收者可直接检查

- 每个玩家 `hand.length + deck.length + discard.length == 20` 始终成立（不含被本次刚打出前）。
- `0 <= hp <= 30`，`shield >= 0`，`sigil >= 0`，`0 <= wick <= wickMax <= 5`。
- `turn ∈ [1,24]`；`winner` 非 null 后所有出牌/结束回合都无效或抛错。
- `log[i].seq === i+1`。相同种子 + 相同操作 → 状态和日志完全相同。
- 卡牌数据只来自 `card-sheet.csv`，不得偷偷改数值或另加未列明的规则。

