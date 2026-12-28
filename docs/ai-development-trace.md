# AI 开发轨迹（可核验记录）· PIK10107

只列实际操作/命令/产物，不是隐藏思维链，也不包含任何凭证或个人隐私。时间为 2026-12-28
（Asia/Shanghai），由本次交付会话记录。所有实现与验证都在本目录及上一级工作目录内完成。

1. **接收阶段3要求**：读 `…/lead_b1_10107_proposal.txt`、`…/lead_problem_10107_20261228.json`
   与现有 `reference/` 五个文件。确认投标承诺：完整 PIK10107 题包、starter、可运行参考成品、
   测试与十项 rubric，48–72h 首交，最多 3 轮修改，代码 MIT / 文档与数据 CC0。
2. **核对规则**：通读 `core.js` 的牌表、发牌、护盾、星印、combo、24回合、AI；核对
   `card-sheet.csv` 与 `core.js` 数值一一对应。确认无真实支付/外网调用。
3. **修复与可测化**：把结果弹层“最大手牌”改成当前手牌；添加 `package.json`；新增 core/AI 的
   Node 测试；第一次运行 22 项中 4 项失败，逐条检查后确认是测试假设错误并修正测试。
4. **Chrome 冒烟**：新增 `tests/ui_smoke.py`，启动 Python 静态服务器（127.0.0.1:8765），
   真实 Chrome 159 执行点击/键盘（不直接调用游戏 API），得到 24/24 checks PASS，0 page/console error。
   生成 `docs/raw/screenshots/01–07`（桌面/规则/开局/中盘/胜利/败局/移动端）。
5. **补齐素材与文档**：写 `task.md`、`rubric.md`、`acceptance-matrix.md`、`README.md`、
   `assets/input/{README,commission,card-sheet,wireframe.svg,deck-and-states,playtest-notes}`、
   本页、设计修订、验证说明、自评、许可证、来源表、starter、验证工具。
6. **实际验证**：重新运行 Node 测试、UI 冒烟、`tools/verify_bundle.py`；结果与退出码见
   `docs/raw/node-tests.txt`、`docs/raw/ui-smoke.json`、`docs/raw/verify-bundle.txt`。
7. **发布/提交**：在本包初始化 Git 仓库并提交到公开 GitHub；平台提交文本与 payload 的证据
   另存到工作区 `douyin-note/lead_solution_10107_*`，不放进本包（避免包含外部账号信息）。

**可核对的边界**：没有向其他平台转账/充值，没有调用付费 API 生成本包素材；未修改其他订单的
文件；没有把用户账号邮箱、令牌、cookie 写入这个公开包。自评是内部预审，不是平台结论。
