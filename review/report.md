# 《星灯牌局》PIK10107 · 内部自评报告（历史版本）

> 本页保留早期测量与自评。静态服务命令已统一。现版的文件大小、校验范围、启动及复测步骤以 [2027-01-02 修订记录](../docs/recheck.md) 为准。历史 Chrome 记录的实际时间见 `ui-smoke.json`，本轮未重新进行视觉评分。

> **性质：作者自审，不是独立评审，也不是 ClawHunt 平台验收结果。** 评分规则由本包的
> `rubric.md` 给出；逐项记录在 `review/scores.json`。最终是否通过由任务方/平台决定。

## 1. 结论

- 题包版本：PIK10107 **v1.0.0**（Visual Coding · 卡牌对战 · 专家）
- 自评：**100 / 100**；所有 ★ 必选项通过；达到内部阈值（≥80）并要求平台复核。
- 功能 **40/40** · 视觉 **25/25** · 定量 **20/20** · 合规/文档 **15/15**。
- 独立可复核：`python -X utf8 tools/verify_bundle.py`（退出码0）；`review/scores.json`
  对27项都写了证据路径；`evidence-index.json` 给出来源/验证证据索引。

## 2. 逐类发现

### 功能（40/40）

- 规则核心独立于 DOM：`reference/js/core.js` 是纯 ESM，使用可预测的种子 PRNG；
  十种牌、护盾、星印、三灯和鸣、24回合裁决与非法操作不变量都有断言。
- Node 22.24.0 与 Node 26.15.1 均 **22 / 22 tests pass, 0 fail, exit 0**
  （`docs/raw/node-tests-node22.txt`、`docs/raw/node-tests.txt`）。
- AI 只使用当前合法手牌，一次性评分、同分取最低下标；AI 对 AI 的同种子结果逐字节相等。
- `docs/raw/ui-smoke.json`：**24/24 checks PASS**，0 page errors、0 console errors、0 warnings，
  本地静态请求只有5个；真实 Chrome 跑通规则对话框、点击/数字键出牌、E 结束、AI 等待锁定、
  同种子重开、新种子、胜利/败局结果与移动端布局。

### 视觉（25/25）

- `docs/raw/screenshots/01-start.png`、`04-mid-duel.png`、`05-victory.png` 显示明确的深蓝夜空 /
  暖金 / 青 / 紫的“星灯”主题，对手→中央→我方→手牌→回合日志的层级清楚。
- 手牌按 kind 用形状、颜色、符号和文字多通道编码，不可出的牌变暗；状态条、回合、灯芯、星印、
  护盾等同步更新。
- `07-mobile.png` 390×844 实拍：DOM 实测横向溢出 ≤1px，三列手牌、顶部控件可读。
- 可访问性已实现语义标题、命名按钮、`progressbar` 的 `aria-valuenow`、`aria-live`、
  原生 `<dialog>`、键盘焦点与 `prefers-reduced-motion`。**未做正式 WCAG 审计/屏幕阅读器用户测试。**

### 定量（20/20）

- `docs/raw/ai-invariants.json`：24 个 invariant-* 种子各重放两次，逐字段相等；结果
  you 21 / rival 3 / draw 0（≥2 种）；120 个 termination-* 种子全部终止于 5–10 回合，
  原因是 KO（≤24 回合上限）；守恒不变量在 `tests/ai.test.mjs` 中断言。
- `reference/` 严格 **5 个静态文件、54,198 字节**（≤80KB）；无依赖、无构建产物、无外部请求。
  说明与证据：`docs/verification.md`、`docs/reference-guide.md`、`docs/raw/ui-smoke.json`。
- 完整哈希清单 `MANIFEST.sha256`（排除自身、验证器生成日志、git内部/缓存），
  `evidence-index.json` 每个路径存在，验证器退出码 0（`docs/raw/verify-bundle.txt`）。

### 合规 / 文档（15/15）

- 四件套同目录：`task.md` 三阶段 brief、`assets/input/` 设计素材、`reference/` 可运行成品、
  `rubric.md`；另附 starter、验收矩阵、原日志和截图、设计修订、AI 开发轨迹、自评。
- `LICENSE` 写明代码 MIT、题面/文档/数据/图形 CC0 1.0，允许训练/评测/改写/再分发；
  `SOURCES.md` 列出逐文件来源、许可与 SHA-256。
- 内容为 PIK10107 原创，无第三方素材、无真实用户数据、无凭证/邮箱/cookie、无真实付款；
  范围外事项已列入 `task.md`，也未混入其他订单。

## 3. 限制与未独立验证

1. 这份报告由交付作者自评，**不是**买方或平台评审；不能预判平台最终验收。
2. 视觉判断基于作者自检与自动布局测量；未做多浏览器矩阵（仅实测 Chrome 159）。
3. V05 是代码/键盘路径检查，不是经认证的无障碍合规；没有招募屏幕阅读器测试者。
4. 稳定性统计是固定种子、确定性 AI 的证据，不代表真实玩家平衡性/趣味性的实证结论；
   没有真人试玩样本。
5. 截图与 UI smoke 是在 Windows 11 + Chrome 159 的本地环境运行；其它环境如略有字体/渲染差异
   应以 `tests/ui_smoke.py` 复跑结果为准。

## 4. 复核入口

```powershell
python -X utf8 tools/verify_bundle.py
node --test tests/core.test.mjs tests/ai.test.mjs
node tests/stats.mjs
# 另一个终端：python -m http.server 8765 --bind 127.0.0.1 --directory reference
python tests/ui_smoke.py
```

原始输出与复现步骤：`docs/verification.md`、`docs/raw/*`。
