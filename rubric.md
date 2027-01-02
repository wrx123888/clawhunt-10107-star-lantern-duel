# 《星灯牌局》PIK10107 · 验收 rubric v1.0

**总分 100 分。达标 = 总分 ≥ 80 且所有标为 ★ 的必选项全部为“是”。**
所有条目都是二元判定：是=得该条满分，否=0 分；不给模糊的印象分。评审者只需使用本目录的
`reference/`、测试命令和浏览器，不采信作者自述。**本 rubric 给候选实现 / 我们的参考成品使用；
它不是平台的最终验收结论。**

环境基线：Windows 11 / Node 22（参考实测 v22.24.0）/ Python 3.12（仅测试用）/ Chrome（参考实测
159.0.8154.113，可用测试用的 Chromium）。所有命令从题包根目录执行；在干净的临时用户目录解压
新副本后复核，缓存与旧状态不算。

2027-01-02 补充取证方法见 [复核记录](docs/recheck.md)。Q01 保留原 22 项门槛，另外 10 项检验边界和控制器。Q02 与视觉项需对受评版本重新检查。历史截图可供比较，不能直接作为当前版得分。

## A. 功能 — 40 分

| 编号 | 分值 | 是/否判定条件（全满足才“是”） | 取法 / 证据 |
|---|---:|---|---|
| F01 ★ | 4 | 静态 HTTP 下打开 `reference/index.html`，控制台无 error/pageerror、无外部网络请求，能看见牌桌、手牌、日志、回合提示。 | `tests/ui_smoke.py` 的 `page-errors`、`console-errors`、`local-only`；`docs/raw/ui-smoke.json` |
| F02 ★ | 3 | 开局种子可为 `?seed=`/输入框；初始 turn=1、active=you、双方 HP30，你的手牌 5、对手 4，灯芯 3/3，双方各 20 张牌总数。 | `tests/core.test.mjs` 的 createGame 测试；UI 初始计数。 |
| F03 ★ | 4 | 结束回合切到对手；AI 行动完回到你；每自己回合抽 1；灯芯上限严格 3→4→5 后封顶 5、回合回满不结转；对手回合不给你回满。 | 同 F02 的 turn progression 测试；UI 的 E/出牌+AIturn 等待断言。 |
| F04 ★ | 7 | 十张牌效果与 `assets/input/card-sheet.csv` 完全一致（伤害、盾、抽牌、星印获得/消耗阈值、多段伤害与提前 KO）。 | `tests/core.test.mjs` 的 spark/candle/mirror/firefly/star_spring/ignite/long_night/thousand/twin_moon/path_lamp 各测试；`reference/js/core.js`。 |
| F05 ★ | 4 | 护盾先吸收、溢出才扣血且不能为负；自己的下回合开始清零，回合外仍生效；多段伤害逐段结算。 | `core.test.mjs` 的 spark_slash、candle_guard…、twin_moon、shield reset。 |
| F06 ★ | 3 | 星印 ≥2 才使燃印变 9 并消耗 2；≥1 才使长夜灯变 13 并消耗 1；千灯终幕按 10+3×全部星印计算再按阶段 2 第 7 条封顶 30，并清空星印；不足条件不消耗。 | `core.test.mjs` 的 ignite/long_night、thousand_lanterns 及 `edge.test.mjs` 上限测试。 |
| F07 ★ | 3 | 本回合第 3 张牌**结算后**（未击破时）+1 护盾并抽 1；每回合仅一次；第 4 张不再触发；护盾同时受消退规则约束。 | `core.test.mjs` 的 path_lamp/三灯和鸣测试。 |
| F08 ★ | 3 | 生命归零立即结束，不能继续出牌/结束回合；第 24 回合结束按 HP→护盾→星印→平局裁决；结束弹结果对话框并有可用重开。 | `core.test.mjs` 的 endTurn/end cap、describeWinner；`ui_smoke.py` 结果弹窗。 |
| F09 ★ | 4 | AI 只选合法牌/合法结束时返回 null；确定性；同分取最小下标；不读取未来牌库/不随机/不用时间；遇可击杀先击杀。 | `tests/ai.test.mjs` 的 legal、tie break、lethal、wrong turn、determinism、invariants。 |
| F10 ★ | 3 | 鼠标点击牌、1–9/0 键出牌、E 结束回合、R 同种子重开、同种子再来一局、新种子、规则对话框均能工作；AI 思考期按钮禁用。 | `ui_smoke.py` 的 keyboard-card、keyboard-end-turn、ai-locked、rematch、new-game、rules-dialog。 |
| F11 | 2 | 边界输入无效时不改状态（负/越界/小数手牌下标、非自己回合、已结束、灯芯不足）；不出现负 HP/负盾/负星印。 | `core.test.mjs` 的 rejects illegal moves、damage 上限、invariants。 |

## B. 视觉 — 25 分

| 编号 | 分值 | 是/否判定条件（全满足才“是”） | 取法 / 证据 |
|---|---:|---|---|
| V01 ★ | 4 | 1440×1040 下牌桌层级清楚：对手区→中央回合/事件→我方区→手牌→日志；文本与按钮不溢出/不重叠。 | 看 `docs/raw/screenshots/01-start.png`；`ui_smoke.py` 初始 DOM 与截图。 |
| V02 ★ | 4 | 明确的原创“上元夜·星灯”主题：深蓝夜空、暖金/青/紫类型色、统一圆角；卡牌按 kind 可区分；不使用外部品牌/图片。 | 看 `01-start.png`、`04-mid-duel.png`、`02-rules.png`；CSS 变量/`card[data-kind]`。 |
| V03 ★ | 4 | 状态可读：当前是谁/第几回合、双方 HP 条、护盾/星印/灯芯/牌库/弃牌数都实时更新；不可出的牌变暗；结算用弹层而不是只改文本；日志自动滚动且显示最近 50 条。 | `index.html` 的 ids、`reference/js/app.js` render；`01-start.png`、`04-mid-duel.png`、`05-victory.png`。 |
| V04 ★ | 4 | 390×844 下没有横向滚动条，手牌 3 列可读，顶部控件可及，不截断关键文字；桌面与移动端保持同一视觉语汇。 | `ui_smoke.py` 的 mobile-overflow（≤1 px）；`07-mobile.png`。 |
| V05 | 4 | 可访问性实践：有 h1/h2 层级、按钮已命名、进度条有 aria-valuenow、动态消息 aria-live、对话框为 `<dialog>`、画面键盘可按 Tab 到达。 | 检查 index.html 语义/aria；`ui_smoke.py` 的键盘路径。不声称通过任何无障碍认证。 |
| V06 | 5 | `prefers-reduced-motion: reduce` 时无过渡/动画；页脚明示 v1.0.0；图标/标题/主题一致；无自动播放音频或闪烁。 | `reference/styles.css` 的 reduced-motion 块；`index.html` 的 footer。 |

## C. 定量 — 20 分

| 编号 | 分值 | 是/否判定条件（全满足才“是”） | 取法 / 证据 |
|---|---:|---|---|
| Q01 ★ | 4 | 从干净副本执行 `node --test tests/core.test.mjs tests/ai.test.mjs`：tests ≥ 22、pass 22、fail 0，退出码 0。 | `docs/raw/node-tests.txt`；`tests/*.test.mjs`。 |
| Q02 ★ | 4 | 按 README 起本地 HTTP 后运行 `python tests/ui_smoke.py`：checks ≥ 24、result PASS、page/console error 均为 0、result dialog 出现且胜利/非胜利两条路径都跑通。 | `tests/ui_smoke.py`；`docs/raw/ui-smoke.json`。 |
| Q03 | 4 | 同一 `seed` 的两局（AI 对 AI 全策略）状态逐字段相等；至少 24 个种子中产生 ≥2 种结果（你胜/潮影胜/平局）；120 个种子全部在 ≤24 回合内终止且每方手中+牌库+弃牌=20。 | `tests/ai.test.mjs` 的 invariant、termination 测试。 |
| Q04 | 3 | 参考成品 `reference/` 只有静态 5 个文件（index+styles+3 个 JS），合计 ≤ 80 KB，无 node_modules、无构建产物、无外部请求。 | 最终文件大小见 README / `docs/verification.md`；`ui_smoke.py` requests 只有本地 5 个 URL。 |
| Q05 | 3 | 证据可复查：原始日志含命令/版本/退出码；`evidence-index.json` 的每个 path 存在；`MANIFEST.sha256` 覆盖包内所有文件且 `verify_bundle.py` 退出码 0。 | `docs/verification.md`、`evidence-index.json`、`tools/verify_bundle.py`、`docs/raw/verify-bundle.txt`。 |
| Q06 | 2 | 规则和 AI 是可在 Node 直接 import 的纯 ESM（无 DOM/timer/random）；`reference` 的 JSON 状态可由种子重现；浏览器 `?seed=seed-1` 能复现玩家胜局。 | `reference/js/core.js`、`ai.js` 顶部 export；`ui_smoke.py` victory。 |

## D. 合规 / 文档 — 15 分

| 编号 | 分值 | 是/否判定条件（全满足才“是”） | 取法 / 证据 |
|---|---:|---|---|
| C01 ★ | 5 | 四件套齐全同目录：`task.md`（三阶段）、`assets/input/`（至少 brief/卡表/线框/试玩记录）、`reference/`（可运行 5 文件）、`rubric.md`。 | 本目录；`tools/verify_bundle.py --structure`。 |
| C02 ★ | 4 | 来源与授权可追溯：`SOURCES.md` 有逐文件生成方式/许可/哈希，`LICENSE` 明确代码 MIT、文档题面图形 CC0 且覆盖训练评测改写；无第三方素材或真实数据。 | `SOURCES.md`、`LICENSE`；`verify_bundle.py` 的 required/license 检查。 |
| C03 | 3 | 独立命名 `PIK10107`，与 `assets/input/card-sheet.csv` 一致；`acceptance-matrix.md` 逐条映射 5 条平台验收标准，且不混入其他单。 | `grep PIK10107` 与 `evidence-index.json`；`acceptance-matrix.md`。 |
| C04 | 3 | 题包不含敏感内容：无 API key/密码/cookie/真实姓名邮箱；无外链资源、无隐性追踪、无真实支付；范围外事项已列在 `task.md`。 | `verify_bundle.py` 的 secret/external scan；`SOURCES.md`。 |

## 评分结算

| 类别 | 满分 | 参考成品自评（见 `review/scores.json`） |
|---|---:|---:|
| 功能 | 40 | 40 |
| 视觉 | 25 | 25 |
| 定量 | 20 | 20 |
| 合规/文档 | 15 | 15 |
| **总计** | **100** | **100（内部预审，非平台验收）** |

任何 ★ 为“否”即不达标，即使总分 ≥80。评审时先逐项回答是/否并填证据路径，再求和。
不因“看起来很美”给分；截图证明视觉，日志/退出码证明定量，`tests` 证明功能。

