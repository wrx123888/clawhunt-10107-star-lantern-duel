# 星灯牌局 · STARLIGHT GAMBIT · PIK10107

一个可独立运行、可出题、可评分、可复核的 **Visual Coding · 卡牌对战 · 专家** 题包。
全部内容为本次原创：纯静态 HTML/CSS/ESM JavaScript，无构建步骤、无外链素材、无账户、无网络请求。

> 四件套： [`task.md`](task.md) · [`assets/input/`](assets/input/) · [`reference/`](reference/) · [`rubric.md`](rubric.md)  
> 附加： [`starter/`](starter/) · [`acceptance-matrix.md`](acceptance-matrix.md) · [`docs/`](docs/) · [`tests/`](tests/) · [`SOURCES.md`](SOURCES.md) · [`LICENSE`](LICENSE) · [`review/`](review/)

## 30 秒试玩

在解压后的题包根目录执行（只需 Python 标准库的静态服务器）：

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

启动后，在浏览器地址栏访问该服务器给出的本机回环地址上的 `/reference/` 路径（默认端口 8765）。
也可以直接打开 `reference/index.html`；用本地 HTTP 服务器可以最接近干净环境复现（不要用 file://
断言模块加载）。该本机地址仅用于本地复现，不是在线交付链接。

- 默认种子 `PIK10107`；地址加 `?seed=seed-1` 可以复现一局玩家获胜的完整演示。
- 点击手牌或按 `1`–`9`、`0` 打出对应位置的牌。`E` 结束回合，`R` 新开同种子牌局；`Tab` / `Enter`
  可完整操作按钮、对话框与手牌。右上角“规则”可看六条规则与十张牌原文。
- 目标：把“潮影”的生命降到 0。每个自己的回合开始回满灯芯、抽 1 张、重置护盾并与回合内三灯和鸣计数；到第 24
  回合结束按生命 → 护盾 → 星印裁决。

## 内容清单

| 目录 | 内容 |
|---|---|
| [`task.md`](task.md) | 三阶段原始需求 brief：委托、试玩后追加、最终交付口径 |
| [`assets/input/`](assets/input/) | 设计 brief、卡牌数据表、线框图、牌堆规则、试玩记录、状态样例（全部虚构原创） |
| [`reference/`](reference/) | 可运行完整参考成品：仅 `index.html`、`styles.css`、`js/core.js`、`js/ai.js`、`js/app.js` 五个静态文件；说明见 [`docs/reference-guide.md`](docs/reference-guide.md) |
| [`rubric.md`](rubric.md) | 100 分是/否评分表：功能 40 · 视觉 25 · 定量 20 · 合规 15；≥80 且必选项全过为达标 |
| [`starter/`](starter/) | 可选空白脚手架：壳页面 + TODO 接口，不含参考规则实现（不放进 reference 服务器） |
| [`tests/`](tests/) | `core.test.mjs`、`ai.test.mjs`（Node 22，无依赖）；`ui_smoke.py`（Python Playwright + 真实 Chrome） |
| [`docs/raw/`](docs/raw/) | 原始测试输出、UI 检查 JSON、7 张 1280×800/390×844 级别实拍截图 |
| [`acceptance-matrix.md`](acceptance-matrix.md) | 平台 5 条验收标准 ↔ 交付物 ↔ 内部评审的逐条映射 |
| [`docs/design-revisions.md`](docs/design-revisions.md) · [`docs/ai-development-trace.md`](docs/ai-development-trace.md) | 设计变更记录与 AI 开发轨迹（非隐藏思维链，只列可核验动作） |
| [`docs/verification.md`](docs/verification.md) · [`docs/reference-guide.md`](docs/reference-guide.md) | 环境、命令、原始结果与复现路径；参考成品运行说明 |
| [`review/`](review/) | 甲方预审式内部评分 `scores.json`、`review/report.md`（自评，不是平台验收结论） |
| [`SOURCES.md`](SOURCES.md) · [`LICENSE`](LICENSE) | 逐文件来源/许可证/哈希汇总；代码 MIT，题面/文档/图形 CC0 |
| [`evidence-index.json`](evidence-index.json) · [`MANIFEST.sha256`](MANIFEST.sha256) · [`tools/verify_bundle.py`](tools/verify_bundle.py) | 证据索引、全量 SHA-256 清单与纯 Python 复核器（不联网、不需要 Node 也能做结构/哈希检查） |

## 规则速览（完整原文见 `reference` 的规则对话框与 `assets/input/card-sheet.csv`）

- 你（织星，先手）对潮影。双方各 30 生命；牌库 20 张 = 10 种牌 × 2 张。
- 开局各抽 4，先手回合开始抽 1（起手 5）；之后每个自己回合抽 1。每回合灯芯回满：
  首回合 3，第二次行动 4，第三次起 5（上限 5），不结转。
- 护盾先吸收伤害，溢出才扣生命；到自己下个回合开始，剩余护盾消退。
- 星印通过萤巡、星泉获得；燃印（≥2 枚）、长夜灯（≥1 枚）、千灯终幕（全部）消耗星印加伤害。
- 每回合打出的第 3 张牌结算后触发一次“三灯和鸣”：+1 护盾并抽 1 张牌。
- 随机性只来自公开种子；`core.js` 没有 `Math.random`、`Date`、计时器或 DOM，AI 没有隐藏状态。

## 验证（最终构建实测）

环境：Windows 11；Node **v22.24.0**（目标环境）与 **v26.15.1**（复核环境）均实测；Python **3.12.10**；Chrome **159.0.8154.113**（Playwright Python）。

```powershell
# 1) 规则与 AI，纯 Node、无依赖
node --test tests/core.test.mjs tests/ai.test.mjs
# 结果：两版 Node 均为 22 tests / 22 pass / 0 fail（docs/raw/node-tests-node22.txt 与 node-tests.txt）

# 2) 真实 Chrome 的 UI 全流程：开局→规则→完整胜利→再来一局→新种子→键盘出牌/结束回合→AI→败局→移动端
python -m http.server 8765 --bind 127.0.0.1 --directory reference   # 另一个终端
python tests/ui_smoke.py
# 结果：24/24 checks PASS，0 page error、0 console error、0 warning（docs/raw/ui-smoke.json）

# 3) 文件清单、链接、授权、证据索引、静态结构
python tools/verify_bundle.py
# 结果见 docs/raw/verify-bundle.txt；退出码 0 为通过
```

实测记录：Node 22/22；Chrome UI 24/24；完整对局两局（`seed-1` 玩家胜，`PIK10107` 潮影胜）；
`chooseAction` 是确定性一步贪心（同分取最小手牌下标），不是随机/预录脚本；120 个种子的 AI 对战都终止；
24 个种子的同种子重放逐字节一致。参考成品 5 个文件、约 54 KB；HTTP 请求只有本地 5 个。

## 目录导航

```
10107-star-lantern-duel/
├─ task.md                    ← 原始需求（三阶段）
├─ rubric.md                  ← 验收 rubric
├─ acceptance-matrix.md
├─ README.md  LICENSE  SOURCES.md  evidence-index.json  MANIFEST.sha256
├─ assets/input/              ← 参考图/数据/文档
├─ reference/                 ← 可运行参考成品
│  ├─ index.html  styles.css
│  └─ js/core.js  js/ai.js  js/app.js
├─ starter/                   ← 可选空白脚手架
├─ tests/                     ← 自动化与 UI 冒烟
├─ tools/verify_bundle.py  tools/make_manifest.py
├─ docs/…                     ← 过程、验证、原始日志、截图
└─ review/…                   ← 内部自评
```

## 来源与边界

- 所有代码、规则、题目叙事、文本、种子与图形由本次生成 / 手写；无第三方图片、字体、音频、
  网络请求、账户、真实用户数据、有效凭证或个人隐私。无真实业务上线、无付费模型/API。
- **代码**（`reference/js/*.js`、`tests/*.mjs`、`tests/ui_smoke.py`、`tools/*.py`、`starter/*`）
  采用 MIT；**题面、文档、图形、数据/卡表**采用 CC0 1.0（允许训练、评测、改写加工）。
  逐文件来源、许可证、生成方式与 SHA-256 见 [`SOURCES.md`](SOURCES.md)；
  统一定稿哈希见 [`MANIFEST.sha256`](MANIFEST.sha256)。
- 版本：PIK10107 v1.0.0。设计变更：见 [`docs/design-revisions.md`](docs/design-revisions.md)。
