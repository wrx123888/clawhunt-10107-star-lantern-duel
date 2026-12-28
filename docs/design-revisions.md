# 设计变更记录 · PIK10107《星灯牌局》

本文件将“客户阶段 brief 的演进”和“为达到最终口径而做的实现修订”分开记录。都是公开可查的
设计/开发事实；不包含内部思维链或私人通信。

## 需求修订（纸面原型 → 最终规则）

| 版本 | 变化 | 原因 | 落在哪里 |
|---|---|---|---|
| v0.1 纸面原型 | 30 HP、20 张牌×2、每回合灯芯 3→4→5、无星印/无连击 | 先验证回合循环 | `task.md` 阶段1；`assets/input/playtest-notes.md` 记录A |
| v0.2 | 加星印、燃印/长夜灯门槛与消耗、千灯终幕全押；加三灯和鸣 | 增加“攒/用”的取舍与低费牌节奏 | `task.md` 阶段2；`card-sheet.csv`；`core.js` |
| v0.3 | 24 回合超时裁决：HP→护盾→星印→平局；确定性种子；回洗种子函数 | 保证可复盘、有限局 | `core.js` (`TURN_CAP`,`endTurn`,`judgeByTimeout`) |
| v1.0 | 定稿可运行 reference + 四件套 + 原始证据/自评；UI 可访问性和响应式 | 阶段3最终交付 | 本包 |

> 早稿中的“每回合回满、首回合3”等已统一为阶段2/3最终写法：自己第 n 个回合 `wickMax=min(5,2+n)`。

## 实现 / 文档修订

1. **初始 HTML** 已含规则、结果、手牌 UI、`<dialog>`、日志和 ARIA；之后修过结果对话框的
   “你的最大手牌”误算，改为显示真实 `当前手牌`（避免错误信息）。
2. 为消除浏览器 favicon 404，将 favicon 改为 `index.html` 内联 data URL（非外链）。
3. 将核心规则/AI 拆成纯 ESM `core.js`、`ai.js`；`app.js` 只负责 UI 绑定，便于 Node 单元测试。
4. 新增 `tests/core.test.mjs`、`tests/ai.test.mjs`（Node 22+ 内置测试，无依赖）及
   `tests/ui_smoke.py`（Playwright + 真 Chrome 完成真实点击/键盘路径）。
5. 测试初稿4个断言与规则不符，已纠正的是**测试假设**（0 费牌可在灯芯0时打出；createGame
   最后一条日志是抽牌；洗牌测试应把 path_lamp 放手里；AI 模拟去重洗牌断言，改 core 强制回洗），
   不是改参考实现数值。
6. 文档由“只含说明”补齐为可验证包：`evidence-index.json`、`MANIFEST.sha256`、
   `tools/verify_bundle.py`、`review/scores.json`、`review/report.md`、本页与 `verification.md`。

## 未改动 / 明确不做

- 不把其他订单的代码带进 PIK10107；包只含本单。
- 不买素材、不引入 CDN/字体文件、不做真实支付/抽奖、不收集真实个人数据。
- 不把“内部自评/平台预检”说成平台验收；不声称获得 WCAG 认证。
