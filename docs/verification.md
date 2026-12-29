# 验证报告 · PIK10107《星灯牌局》v1.0.0

本页是**作者实际运行**的自然语言索引；原始 TAP/JSON/截图保存在 `docs/raw/`。
“验证通过”只表示本包的脚本与本地环境实测结果，不是 ClawHunt 平台的验收/付款结论。

## 1. 环境

| 项目 | 实测值 |
|---|---|
| OS | Microsoft Windows 11 专业版，build 26300 |
| Python | 3.12.10（标准库静态服务器、校验器） |
| Node（目标） | v22.24.0 — 通过 |
| Node（当前 PATH 复核） | v26.15.1 — 通过 |
| Chrome | 159.0.8154.113（真实 Chrome；Playwright Python 驱动） |
| Playwright/截图 | 1440×1040 桌面和 390×844 移动；7 张 PNG 在 `docs/raw/screenshots/` |
| 工作目录 | 解压后的题包根（全部命令从根执行） |

日期：2026-12-28（Asia/Shanghai）。不依赖全局 npm 包、不联网、不调用模型或付费 API。

## 2. 命令与实际结果

### A. Node 规则/AI 测试（两版 Node）

```powershell
# 安装的 Node 22 二进制（不使用它跑任何网络操作）
& '...\node-v22.24.0-win-x64\node.exe' --test tests/core.test.mjs tests/ai.test.mjs
# 退出码 0；tests 22 / pass 22 / fail 0 / duration 215.0854ms
node --test tests/core.test.mjs tests/ai.test.mjs
# Node v26.15.1；退出码 0；tests 22 / pass 22 / fail 0
node tests/stats.mjs
# 退出码 0；下方统计的直接 JSON 输出
```

原始日志（含 COMMAND/NODE/EXIT_CODE 头与 TAP）：
`docs/raw/node-tests-node22.txt`、`docs/raw/node-tests.txt`。

### B. UI 冒烟（真实 Chrome、本地 HTTP）

```powershell
python -m http.server 8765 --bind 127.0.0.1
python tests/ui_smoke.py
```

`ui_smoke.py` 通过 `page.click`、`page.keyboard.press/insert_text` 和等待 AI 的650ms节拍
驱动真实点击/键盘；不是直接调用游戏逻辑改状态。实测时间 **2026-12-29T23:49:58+08:00**：

- `result: PASS`，**24/24 checks 通过**（`docs/raw/ui-smoke.json`）
- **page_errors 0、console_errors 0、console_warnings 0**
- `requests` 仅本地 5 个相对路径（`/`、`/js/ai.js`、`/js/app.js`、`/js/core.js`、`/styles.css`；favicon为内联 data URL，不请求）。报告不记录本机 origin，避免把测试地址当成交付链接。
- `environment_injected_requests.count = 15` 是主机安全软件向 Chrome 注入脚本的请求，不是游戏代码发出的；`local-only` 断言将它们单列，任何其他非本地请求仍会使测试失败。
- 覆盖：初始牌面/HP/手牌、规则对话框、点击出牌、数字键出牌、E结束并等AI回、
  AI思考期锁定、同种子重开、新种子、胜利与败局结果、对话框关闭/再来一局、移动端无溢出。
- 截图采于同一 Chrome：`docs/raw/screenshots/01-start.png` 等 7 张；原尺寸 1440×1040/390×844。

页面截图的人工检查结论（作者自检）：`01`/`04`/`05`/`06` 正常显示牌桌、双方立绘、手牌、结果；
`02` 规则十张牌列出；`07` 手机竖屏可读；无文字重叠或横向截断（自动断言见 ui-smoke）。

### C. AI 不变量 / 终止性原始统计

`docs/raw/ai-invariants.json` 由 `node tests/stats.mjs` 生成（退出码0，Node v26.15.1）：

```json
{"node":"v26.15.1","invariantSeeds":24,"terminationSeeds":120,"outcomes":{"you":21,"rival":3,"draw":0},"endReasons":{"ko":120},"maxTurns":10,"minTurns":5,"distinctStates":6}
```

`tests/ai.test.mjs` 同时对同种子的完整状态做 `deepEqual`，并对每方手牌+牌库+弃牌=20、HP 0–30、
星印/护盾非负、灯芯上限≤5、回合≤24、日志 seq 连续等作断言。结果至少2种、长度至少3种变化。
这证明的是确定性和不变量，不是对真人平衡性的统计结论。

### D. 参考成品静态规模与引用的资源

```
reference files=5 bytes=54198
  index.html 8271  styles.css 19175  js/core.js 12162  js/ai.js 2798  js/app.js 11792
```

无 `node_modules`、无构建步骤、无产物目录、无第三方图片/字体/CDN，游戏代码不发起外部请求。说明与规则原文：
`docs/reference-guide.md`（`reference/` 内不另放 README，保持严格5文件）。`index.html` 的 SVG
favicon 是 `data:` 内联；其中的 XML 命名空间字符串不是网络请求。

### E. 证据/哈希复核

```powershell
python -X utf8 tools/make_evidence_index.py
python -X utf8 tools/make_manifest.py
python -X utf8 tools/verify_bundle.py
```

最后一条的完整输出在 `docs/raw/verify-bundle.txt`，退出码 **0**，末行 `RESULT: PASS — all N checks passed`
（N 为该次实际计数）。验证器检查：清单格式/唯一性/完整性/逐文件 SHA-256、必需文件、
四件套结构、reference 恰好5个文件且≤80KB、证据索引每个路径存在、无密钥/邮箱/个人路径模式、
参考实现无 `Math.random`/时/ DOM API、日志标记、统计计数。
`MANIFEST.sha256` 有意不覆盖自身、生成在后的 `docs/raw/verify-bundle.txt`、`.git` 与缓存；
其余所有包文件（包括本报告、证据索引、来源表）均覆盖。

## 3. 可复现的最短路径

1. 解压后从根运行 `node --test tests/core.test.mjs tests/ai.test.mjs`（Node22或更新）→ 22/22。
2. 在根开 `python -m http.server 8765 --bind 127.0.0.1`；在浏览器打开该本机服务器的 8765 端口及 `/reference/` 路径即试玩；想复现玩家胜局加 `?seed=seed-1`。这是本地复现地址，不是在线交付链接。
3. （可选）`python tests/ui_smoke.py` 需 Python Playwright 和 Chrome；会重新生成截图/JSON。
4. `python -X utf8 tools/verify_bundle.py` 从头核验哈希和证据。

**边界**：未把内部自评当作平台验收；未上传或调用外部支付；未声称通过 WCAG 认证；
未销售或含有真实奖品；试玩/统计数据仅来自本目录脚本。
