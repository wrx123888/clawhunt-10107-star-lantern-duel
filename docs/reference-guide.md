# reference/ · 《星灯牌局》完整参考成品

**成品，不是空白模板。** 五个静态文件，无构建步骤、无 npm 依赖、无外部网络请求、无遥测。

## 运行

从**题包根目录**开一个静态服务器：

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory reference
```

然后在该服务器给出的本机回环地址上访问 `/` 路径（默认端口 8765）。该地址仅用于本地复现，不是在线交付链接。

- 无参数种子：`PIK10107`。
- `?seed=seed-1`：按 `2 E 1 E 3 1`，每次结束回合后等到自己行动，详见 [输入表](recheck.md)。
- 输入框可输入任意非空种子后按“新开牌局”；`R` 用当前种子重开。
- 模块脚本通常受 `file://` CORS 限制，**需要 HTTP 服务器**。

## 文件

| 文件 | 作用 |
|---|---|
| `index.html` | 语义化牌桌 DOM、规则/结果 `<dialog>`、内联 SVG favicon；无外部资源引用 |
| `styles.css` | 深蓝/暖金/青/紫主题、三列响应式手牌、焦点环、`prefers-reduced-motion` 适配 |
| `js/core.js` | 纯 ESM 规则核心（无 DOM / `Math.random` / 时间）：发牌、出牌、护盾/星印、三灯和鸣、24 回合裁决、日志 |
| `js/ai.js` | 一步可解释确定性 AI：只用当前手牌与合法动作，不读未来牌库 |
| `js/app.js` | DOM 绑定：点击/数字键出牌、E 结束回合、R 同种子重开、650ms AI 节拍、规则/结果对话框、日志 |

## 操作

点击一张手牌即可打出；也可用 `1`–`9`、`0` 对应前十个手牌位置。`E` 结束回合；`R` 用当前种子重开；
`Tab` 聚焦按钮/手牌/输入框，`Enter` 或 `Space` 激活。右上角“规则”可查看六条规则与十种牌原文。
可用 `?seed=<非空种子>` 直达；输入框允许最多 40 个字符，全空白回退到默认种子。

## 规则逐条（最终口径）

1. 你=织星，先手；对手=潮影。双方 HP 30/30。10 种牌各 2 张=20/人。每方开局抽 4，
   `you` 第一回合开始再抽 1（手牌5）；此后每个自己回合开始抽1。
2. 每个自己回合开始：清空**自己的**旧护盾 → `turns += 1` → `wickMax = min(5, 2+turns)` →
   `wick = wickMax` → 抽1。因此你的灯芯上限 3 → 4 → 5 封顶；对手也独立推进。
3. 伤害先扣护盾，溢出才扣 HP；HP/护盾/星印永不为负；到对手下个“自己回合开始”才清空旧盾。
4. 星印：萤巡得1+造成3伤；星泉得2；燃印星印≥2则消耗2、总伤9，否则3；长夜灯≥1则消耗1、
   总伤13，否则9；千灯终幕消耗全部星印，基础值 `10 + 3×消耗数量`。所有单次伤害与护盾总量上限均为 30。效果与阈值以 `card-sheet.csv` 为准。
5. 每回合**第3张牌完整结算后**、若对手仍存活，触发一次“三灯和鸣”：+1 护盾、抽1张牌。
   第4张及以后不再触发；若第3张直接击杀，不进入 combo（游戏立即结束）。
6. `turn === 24` 的回合结束后不进入下一回合：HP → 护盾 → 星印 依次比较高者胜；仍相同则
   `winner="draw"`, `endReason="turn_cap"`。HP 归零 `winner=<攻击方>`, `endReason="ko"`。
7. 确定性：洗牌和弃牌堆回洗均由 seed+角色+回洗次数派生的固定 PRNG 完成。相同种子+相同操作
   逐字段得到相同状态/日志/AI 决策。AI `chooseAction` 遍历当前合法手牌，算一步静态分；
   同分取最小手牌下标；没有正收益可选则停止（返回 `null`），不会读取牌库未来。
8. 非法输入（越界手牌下标、非当前行动者、已结束、灯芯不够）不改变状态（或抛明确异常）。
9. 结果对话框显示回合、双方 HP、双方星印、双方护盾、种子、结束原因；日志可滚动；规则与结果
   用原生 `<dialog>`；按钮有名称；HP 使用 `progressbar` ARIA；动态区使用 `aria-live`。
10. 无外链图片/字体/脚本/预加载；为减少 favicon 404，favicon 用 data URL 内联。

## 可直接 import 的接口

`js/core.js` exports：`GAME_ID`, `GAME_VERSION`, `START_HP`, `TURN_CAP`, `PLAYER_META`,
`CARD_DEFS`, `DECK_IDS`, `addLog`, `other`, `actorName`, `cloneState`, `getCard`, `createGame`,
`previewAction`, `isPlayable`, `playableIndices`, `playCard`, `endTurn`, `describeWinner`。

`js/ai.js` exports：`scoreAfter(before, after, actor)`, `chooseAction(state, actor=state.active)`,
`runAiTurn(state, actor=state.active)`。

`createGame` 返回**普通可变 JSON 对象**（详见 `../assets/input/sample-state.json`），不是类实例。
`playCard(state, actor, handIndex)` 与 `endTurn(state)` 均原地更新，前者返回出牌摘要，后者返回当前行动方或裁决结果（已结束为 `null`）；非法操作抛
`Error`/`RangeError`，测试可断言原状态逐字段未变。`AI` 的 `chooseAction` 返回手牌下标或 `null`。

## 测试入口

由题包根目录：

```powershell
python -X utf8 tools/check_clean.py
python tests/ui_smoke.py        # 需先开 8765 静态服务器、Python Playwright 与 Chrome
```

UI 冒烟不修改游戏源码、不直接调用 `playCard` 改状态。它用真实 `page.click` / `page.keyboard`，
等待 650ms AI 节拍，验证合法操作和结果；复跑时截图和 JSON 写入包外临时目录。`../docs/raw/screenshots/` 保留 2026-12-29 记录。

## 没有做的事

- 没有联网联机、账号、后端、支付、真实奖品或抽奖；不提供真实货币价值。
- 没有第三方字体/图片/音频/CDN；没有必要构建 node_modules。
- 没有宣称通过 WCAG 认证；只做了可访问性实现与自检。
