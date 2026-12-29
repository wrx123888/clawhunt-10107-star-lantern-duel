# starter/ · PIK10107 可选空白脚手架

这是给候选人的**可选**起点，不是参考实现，也不计入 `reference/` 的 5 个静态文件。
它只提供最小 HTML 壳与未实现的 ESM 接口，刻意不含洗牌、伤害、星印、AI 或任何答案逻辑。
可以从零自行搭建；只需满足根目录 `task.md` 的最终口径和 `rubric.md`。

## 本地看壳

```powershell
python -m http.server 8766 --bind 127.0.0.1 --directory starter
```

启动后在浏览器访问该服务器监听的本机回环地址（默认端口 8766）上的根路径。页面会明确显示
NOT IMPLEMENTED。把项目根解压后也可从根目录 `python -m http.server 8765 --bind 127.0.0.1`
访问 `/starter/`。这些本机地址仅用于本地复现，不是在线交付链接。

## 要补的接口（建议，命名可自定；最终以 `rubric.md` 为准）

- `js/core.js`: `createGame(seed)`、`playCard(state, actor, handIndex)`、`endTurn(state)`，
  并让状态是普通 JSON 对象；不导入 DOM、不使用 `Math.random`/时钟。
- `js/ai.js`: 确定性 `chooseAction(state, actor)` 和 `runAiTurn(state, actor)`。
- `js/app.js`: 用真实 DOM 交互读/写这些状态；`<dialog>` 规则与结果；键盘 `1–0`/`E`/`R`。

输入口径：`../assets/input/card-sheet.csv` 与 `../task.md` 阶段 3；验收：`../rubric.md`。

本目录代码按 MIT 授权（见根目录 `LICENSE`）。可复制、修改、删除而不影响评审。
