# Platform acceptance matrix — PIK10107

This maps the five buyer acceptance criteria for order 10107 to concrete files and reproducible evidence.
`review/scores.json` is an internal pre-review, **not** the platform's acceptance decision.

| # | 验收标准（原文摘要） | 交付物 / 逐条对应 | 复现方法 / 证据 |
|---:|---|---|---|
| 1 | 一道完整的「卡牌对战·Visual Coding 网页游戏·专家」题：原始需求、输入素材、参考成品、rubric 四部分齐全，同一目录/仓库。 | `task.md`（三阶段 brief）；`assets/input/`（`commission.md`、`card-sheet.csv`、`wireframe.svg`、`deck-and-states.md`、`playtest-notes.md`）；`docs/reference-guide.md`（成品说明）与 `reference/index.html`+js/css；`rubric.md`。 | `tools/verify_bundle.py` 的 structure / required sections；`evidence-index.json` 的 TST-01、REF-01、INP-01；根 README 目录清单。 |
| 2 | 参考成品能在干净环境启动运行，与原始需求逐条对应，达可交付水准。 | 纯静态参考成品，无构建无外链；`docs/reference-guide.md` 的运行命令 + 规则原文；`docs/verification.md` 环境/命令。Node 22/22，Chrome 24/24，完整玩家胜 `?seed=seed-1` 与潮影胜 `?seed=PIK10107`，移动端不溢出。 | `docs/raw/node-tests.txt`；`docs/raw/ui-smoke.json`；`docs/raw/screenshots/` 7 张；`docs/raw/verify-bundle.txt`。 |
| 3 | rubric 对视觉、功能、定量结果各有可判定（是/否）的达标条件。 | `rubric.md`：功能 40（F01–F11）、视觉 25（V01–V06）、定量 20（Q01–Q06）、合规 15（C01–C04）；每条含分值、阈值/量法/证据，★ 必选项，≥80 过线。 | `review/scores.json` 逐条 yes + evidence；`review/report.md` 预审；`docs/verification.md` 给测量值。 |
| 4 | 附素材来源与授权说明（覆盖训练并允许改写）。 | `SOURCES.md` 逐文件：原创生成方式、许可证、SHA-256；`LICENSE` 双授权（代码 MIT；题面/文档/图形 CC0 1.0，包括训练、评测、改写加工）；无真实数据/隐私/有效凭证；无外链素材。 | `SOURCES.md` 表、`MANIFEST.sha256`；`tools/verify_bundle.py` 的 source/license/secret 检查。 |
| 5 | 属指定场景与题型，不与其他单重复。 | 独立命名 **PIK10107《星灯牌局 / STARLIGHT GAMBIT》**，卡表 10 种原创牌、种子化 7-file 参考成品、独立状态/叙事/图形与 5 个测试产物；无其他任务编号或同系列内容混入。 | 根 `task.md`；`reference/js/core.js` 的 `GAME_ID="PIK10107"`；CSV；`evidence-index.json`。 |

## 复核顺序（给买家）

1. 读 `task.md`（最终口径以阶段 3 为准）与 `rubric.md` 的 ★ 条目。
2. 根目录起 `python -m http.server 8765 --bind 127.0.0.1`，在浏览器地址栏访问该服务器给出的本机回环地址上的 `/reference/` 路径（默认端口 8765）；
   点“规则”，再按 `E` / `1`–`0` 玩一局。`?seed=seed-1` 是玩家胜局演示，`PIK10107` 是潮影胜。该地址仅用于本地复现，不是在线交付链接。
3. 运行 `node --test tests/core.test.mjs tests/ai.test.mjs` → 见 `docs/raw/node-tests.txt` 22/22。
4. 另终端起 `python -m http.server 8765 --bind 127.0.0.1 --directory reference`，跑
   `python tests/ui_smoke.py` → 24/24、0 console/page error，生成/覆盖 7 张截图。
5. 跑 `python tools/verify_bundle.py` 确认结构、哈希、授权、证据索引。

**自评结果：100/100，必选项全部为是。** 这是内部预审（`review/scores.json`），最终以买家打分与
平台验收为准；本包不声称任何外部认证（如 WCAG 认证）。
