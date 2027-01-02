# 星灯牌局 · STARLIGHT GAMBIT · PIK10107

一个可独立运行、可出题、可评分、可复核的 **Visual Coding · 卡牌对战 · 专家** 题包。
全部内容为本次原创：纯静态 HTML/CSS/ESM JavaScript，无构建步骤、无外链素材、无账户、无外部网络请求。

> 四件套： [`task.md`](task.md) · [`assets/input/`](assets/input/) · [`reference/`](reference/) · [`rubric.md`](rubric.md)  
> 附加： [`starter/`](starter/) · [`acceptance-matrix.md`](acceptance-matrix.md) · [`docs/`](docs/) · [`tests/`](tests/) · [`SOURCES.md`](SOURCES.md) · [`LICENSE`](LICENSE) · [`review/`](review/)

## 30 秒试玩

从解压后的题包根目录执行以下命令，Python 只提供五个成品文件。

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory reference
```

访问本机 `127.0.0.1:8765/?seed=seed-1`。请使用 HTTP，直接双击文件可能被浏览器的 ES 模块策略拦截。依次按 `2 E 1 E 3 1`，每个 E 后等待潮影完成行动，第 5 回合应出现胜利窗。[另一路输入和逐项复核](docs/recheck.md) 也提供第 10 回合的败局。

- 默认种子为 `PIK10107`，种子决定发牌，胜负还取决于选择的牌。
- 点击手牌或按 `1`–`9`、`0` 打出对应位置的牌。`E` 结束回合，`R` 新开同种子牌局；`Tab` / `Enter`
  可完整操作按钮、对话框与手牌。右上角“规则”可看六条规则与十张牌原文。
- 目标：把“潮影”的生命降到 0。每个自己的回合开始回满灯芯、抽 1 张、重置护盾与回合内三灯和鸣计数；到第 24
  回合结束按生命 → 护盾 → 星印裁决。

## 复核两局的每一步

解压整个仓库，用 Node 22 或更新版本运行 `node tools/replay_rounds.mjs`。不需要浏览器、npm 安装或服务器。程序读取两份 TAP，核对玩家输入，调用成品的规则与对手策略，比较 23 次输入后的状态和 [逐步记录](docs/raw/recheck-20270102/rounds.json)。[回放源码](tools/replay_rounds.mjs) 与 [采样说明](docs/recheck.md) 可直接检查。以下生命值依次为织星、潮影。

| 种子 | 玩家操作 | 终局 |
|---|---|---|
| `seed-1` | `2 E 1 E 3 1` | 回合 5，11 / 0，胜 |
| `PIK10107` | `1 1 E 3 4 E 4 1 3 1 E 1 1 E 1 1 E` | 回合 10，0 / 3，负 |

## 内容清单

| 目录 | 内容 |
|---|---|
| [`task.md`](task.md) | 三阶段原始需求 brief：委托、试玩后追加、最终交付口径 |
| [`assets/input/`](assets/input/) | 设计 brief、卡牌数据表、线框图、牌堆规则、试玩记录、状态样例（全部虚构原创） |
| [`reference/`](reference/) | 可运行完整参考成品：仅 `index.html`、`styles.css`、`js/core.js`、`js/ai.js`、`js/app.js` 五个静态文件；说明见 [`docs/reference-guide.md`](docs/reference-guide.md) |
| [`rubric.md`](rubric.md) | 100 分是/否评分表：功能 40 · 视觉 25 · 定量 20 · 合规 15；≥80 且必选项全过为达标 |
| [`starter/`](starter/) | 可选空白脚手架：壳页面 + TODO 接口，不含参考规则实现（不放进 reference 服务器） |
| [`tests/`](tests/) | 四组 Node 测试（32 项，无依赖）；`ui_smoke.py`（Python Playwright + 真实 Chrome） |
| [`docs/raw/`](docs/raw/) | 原始测试输出、UI 检查 JSON、历史 Chrome 的 7 张桌面与移动截图、两套新复核记录 |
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
- 单次伤害与护盾总量上限均为 30。护盾先吸收伤害，溢出才扣生命；到自己下个回合开始，剩余护盾消退。
- 星印通过萤巡、星泉获得；燃印（≥2 枚）、长夜灯（≥1 枚）、千灯终幕（全部）消耗星印加伤害。
- 每回合打出的第 3 张牌结算后若对手还存活，触发一次“三灯和鸣”：+1 护盾并抽 1 张牌。
- 随机性只来自公开种子；`core.js` 没有 `Math.random`、`Date`、计时器或 DOM，AI 没有隐藏状态。

## 验证与复现

```powershell
python -X utf8 tools/verify_bundle.py
python -X utf8 tools/check_clean.py
```

2027-01-02 在 Node 22.23.4 和 26.15.1 的干净副本各跑通 32 项，5 个静态文件共 55,941 字节，HTTP 逐字节和 MIME 均匹配。24 个种子逐字段一致，另 120 局均在第 5–10 回合结束。详见 [规则修复、测试方法和原始记录](docs/recheck.md)。

`docs/raw/ui-smoke.json`、七张截图及原作者评分保留为历史资料。2026-12-29 的 Chrome 结果为 24/24。本次测试覆盖逻辑、事件处理与资源加载，改动后的浏览器视觉和 Q02 仍需单独核验。需要进行 Q02 时，保持上述静态服务运行，另开终端执行 `python tests/ui_smoke.py`。脚本需要 Python Playwright 和本地 Chrome，默认写入包外临时目录。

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
├─ tools/verify_bundle.py  tools/check_clean.py  tools/replay_rounds.mjs
├─ docs/…                     ← 过程、验证、原始日志、截图
└─ review/…                   ← 内部自评
```

## 来源与边界

- 所有代码、规则、题目叙事、文本、种子与图形由本次生成 / 手写；无第三方图片、字体、音频、
  外部网络请求、账户、真实用户数据、有效凭证或个人隐私。无真实业务上线、无付费模型/API。
- **代码**（`reference/js/*.js`、`tests/*.mjs`、`tests/ui_smoke.py`、`tools/*.py`、`tools/*.mjs`、`starter/*`）
  采用 MIT；**题面、文档、图形、数据/卡表**采用 CC0 1.0（允许训练、评测、改写加工）。
  逐文件来源、许可证、生成方式与 SHA-256 见 [`SOURCES.md`](SOURCES.md)；
  统一定稿哈希见 [`MANIFEST.sha256`](MANIFEST.sha256)。
- 状态格式 PIK10107 v1.0.0，修订日期 2027-01-02。设计变更：见 [`docs/design-revisions.md`](docs/design-revisions.md)。
