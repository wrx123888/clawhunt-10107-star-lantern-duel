# Platform acceptance matrix — PIK10107

This maps the five buyer acceptance criteria for order 10107 to concrete files and reproducible evidence.
`review/scores.json` is an internal pre-review, **not** the platform's acceptance decision.

| # | 验收标准（原文摘要） | 交付物 / 逐条对应 | 复现方法 / 证据 |
|---:|---|---|---|
| 1 | 一道完整的「卡牌对战·Visual Coding 网页游戏·专家」题：原始需求、输入素材、参考成品、rubric 四部分齐全，同一目录/仓库。 | `task.md`（三阶段 brief）；`assets/input/`（`commission.md`、`card-sheet.csv`、`wireframe.svg`、`deck-and-states.md`、`playtest-notes.md`）；`docs/reference-guide.md`（成品说明）与 `reference/index.html`+js/css；`rubric.md`。 | `tools/verify_bundle.py` 的 structure / required sections；`evidence-index.json` 的 EV-TASK、EV-REF-01、EV-INP-01；根 README 目录清单。 |
| 2 | 参考成品能在干净环境启动运行，与原始需求逐条对应，达可交付水准。 | 纯静态参考成品，无构建无外链；`docs/reference-guide.md` 的运行命令 + 规则原文；[干净复核](docs/recheck.md) 记录 5 个 HTTP 资源及两版 Node 32/32。 | `docs/raw/recheck-20270102/` 有输入哈希与两条胜负路径。历史 Chrome 24/24 见 `docs/raw/ui-smoke.json` 和 7 张截图，当前版视觉待复核。 |
| 3 | rubric 对视觉、功能、定量结果各有可判定（是/否）的达标条件。 | `rubric.md`：功能 40（F01–F11）、视觉 25（V01–V06）、定量 20（Q01–Q06）、合规 15（C01–C04）；每条含分值、阈值/量法/证据，★ 必选项，≥80 过线。 | `review/scores.json` 逐条 yes + evidence；`review/report.md` 预审；`docs/recheck.md` 给本次测量值。 |
| 4 | 附素材来源与授权说明（覆盖训练并允许改写）。 | `SOURCES.md` 逐文件：原创生成方式、许可证、SHA-256；`LICENSE` 双授权（代码 MIT；题面/文档/图形 CC0 1.0，包括训练、评测、改写加工）；无真实数据/隐私/有效凭证；无外链素材。 | `SOURCES.md` 表、`MANIFEST.sha256`；`tools/verify_bundle.py` 的 source/license/secret 检查。 |
| 5 | 属指定场景与题型，不与其他单重复。 | 独立命名 **PIK10107《星灯牌局 / STARLIGHT GAMBIT》**，卡表 10 种原创牌、种子化 5 文件成品与独立状态、叙事及图形；无其他任务编号或同系列内容混入。 | 根 `task.md`；`reference/js/core.js` 的 `GAME_ID="PIK10107"`；CSV；`evidence-index.json`。 |

## 复核顺序

1. 对照 [三轮委托](task.md)、[输入数据](assets/input/) 与 [评分表](rubric.md) 的 ★ 条目。
2. 在根目录执行 `python -X utf8 tools/verify_bundle.py` 和 `python -X utf8 tools/check_clean.py`。
3. 按 [试玩步骤](docs/recheck.md) 用 `--directory reference` 启动服务，使用两条输入路径。Q02 复跑写到包外新目录，核对页面错误、截图和移动端布局。

`review/scores.json` 为历史自评。新测试的通过数量仅描述本轮实测范围，最终评分由验收方确定。
