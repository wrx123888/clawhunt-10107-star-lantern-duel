#!/usr/bin/env python3
"""Regenerate evidence-index.json (all referenced paths must exist).

Run from the package root:
    python -X utf8 tools/make_evidence_index.py
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

ENTRIES = [
    ("EV-CLEAN", "2027-01-02 干净副本与复核命令", ["docs/recheck.md", "tools/check_clean.py",
        "tests/controller.test.mjs", "tests/edge.test.mjs", ".gitattributes"]),
    ("EV-ROUNDS", "固定输入逐步核对胜负两局", ["tools/replay_rounds.mjs", "docs/raw/recheck-20270102/rounds.json"]),
    ("EV-N22", "Node 22 干净复核与 TAP", ["docs/raw/recheck-20270102/node22/clean.json", "docs/raw/recheck-20270102/node22/tests.tap"]),
    ("EV-N26", "Node 26 干净复核与 TAP", ["docs/raw/recheck-20270102/node26/clean.json", "docs/raw/recheck-20270102/node26/tests.tap"]),
    ("EV-TASK", "三阶段原始需求与范围外事项", ["task.md"]),
    ("EV-INP-01", "设计委托 brief 与输入素材说明", ["assets/input/commission.md", "assets/input/README.md"]),
    ("EV-INP-02", "十张牌最终数据表", ["assets/input/card-sheet.csv"]),
    ("EV-INP-03", "线框图和最终布局", ["assets/input/wireframe.svg"]),
    ("EV-INP-04", "牌堆规则、24回合状态与状态样例", ["assets/input/deck-and-states.md", "assets/input/sample-state.json"]),
    ("EV-INP-05", "三轮试玩记录、增补需求和设计修订", ["assets/input/playtest-notes.md", "docs/design-revisions.md"]),
    ("EV-REF-01", "可运行参考成品的五个静态文件", ["reference/index.html", "reference/styles.css", "reference/js/core.js", "reference/js/ai.js", "reference/js/app.js"]),
    ("EV-REF-02", "参考成品的运行、规则与导入接口说明", ["docs/reference-guide.md"]),
    ("EV-RUBRIC", "PIK10107 卡牌对战题验收标准（100分二元表）", ["rubric.md"]),
    ("EV-AC", "平台5条验收标准↔交付物↔自评映射", ["acceptance-matrix.md"]),
    ("EV-REVIEW", "作者自评27项评分记录与报告（非平台验收）", ["review/scores.json", "review/report.md"]),
    ("EV-TEST-01", "规则与 AI 的 Node 单元测试源码", ["tests/core.test.mjs", "tests/ai.test.mjs", "tests/stats.mjs"]),
    ("EV-TEST-02", "Playwright 真实 Chrome UI 冒烟源码", ["tests/ui_smoke.py"]),
    ("EV-RAW-01", "Node 22 原始 TAP：22 tests 22 pass 0 fail exit0", ["docs/raw/node-tests-node22.txt"]),
    ("EV-RAW-02", "Node 26 原始 TAP：22 tests 22 pass 0 fail exit0", ["docs/raw/node-tests.txt"]),
    ("EV-RAW-03", "UI 24/24 checks PASS JSON：无 page/console error", ["docs/raw/ui-smoke.json"]),
    ("EV-RAW-04", "24/120 种子确定性、终止和结果统计", ["docs/raw/ai-invariants.json"]),
    ("EV-SHOT-01", "桌面初始牌桌实拍", ["docs/raw/screenshots/01-start.png"]),
    ("EV-SHOT-02", "规则对话框（十张牌）实拍", ["docs/raw/screenshots/02-rules.png"]),
    ("EV-SHOT-03", "seed-1 开局实拍（玩家胜路径）", ["docs/raw/screenshots/03-opening-seed-1.png"]),
    ("EV-SHOT-04", "中盘对局/护盾星印灯芯状态实拍", ["docs/raw/screenshots/04-mid-duel.png"]),
    ("EV-SHOT-05", "胜利/结算结果对话框实拍", ["docs/raw/screenshots/05-victory.png"]),
    ("EV-SHOT-06", "败局/结算结果对话框实拍", ["docs/raw/screenshots/06-defeat.png"]),
    ("EV-SHOT-07", "390×844 移动端竖屏实拍", ["docs/raw/screenshots/07-mobile.png"]),
    ("EV-DEV", "AI 开发轨迹（可核验动作，无隐藏思维链）", ["docs/ai-development-trace.md"]),
    ("EV-VERIFY", "环境、命令、实测结果和复现步骤", ["docs/verification.md", "docs/raw/verify-bundle.txt"]),
    ("EV-TOOLS", "离线清单/验证/索引生成工具", ["tools/verify_bundle.py", "tools/make_manifest.py", "tools/make_evidence_index.py"]),
    ("EV-SRC", "逐文件来源、许可证和哈希；代码MIT/文档CC0", ["SOURCES.md", "LICENSE"]),
    ("EV-MANIFEST", "全包 SHA-256 清单", ["MANIFEST.sha256"]),
    ("EV-STARTER", "可选空白 starter（不是参考实现）", ["starter/index.html", "starter/styles.css", "starter/README.md", "starter/js/core.js", "starter/js/ai.js", "starter/js/app.js"]),
    ("EV-PKG", "测试/统计入口和包元数据", ["package.json", ".gitignore"]),
]


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    entries = []
    for ident, claim, paths in ENTRIES:
        for rel in paths:
            if not (ROOT / rel).exists():
                raise FileNotFoundError(rel)
        # SOURCES.md itself lists evidence-index hashes and MANIFEST.sha256
        # contains this file's hash; recording their hashes here would create
        # a circular fingerprint. Only SOURCES.md is hashed by the final manifest.
        non_circular = {"SOURCES.md", "MANIFEST.sha256"}
        entries.append({
            "id": ident,
            "claim": ("历史记录 · " if ident.startswith(("EV-RAW-", "EV-SHOT-")) or ident in ("EV-VERIFY", "EV-REVIEW") else "") + claim,
            "paths": paths,
            "sha256": {rel: sha256(ROOT / rel) for rel in paths
                       if (ROOT / rel).is_file() and rel not in non_circular},
        })
    payload = {
        "schema": "clawhunt.internal.evidence-index.v1",
        "task": "PIK10107",
        "version": "1.0.0+20270102",
        "note": "Author-produced internal evidence index; paths are relative to the package root. Not a platform acceptance record.",
        "entries": entries,
    }
    out = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    (ROOT / "evidence-index.json").write_text(out, encoding="utf-8", newline="\n")
    print(f"wrote evidence-index.json: {len(entries)} entries, {sum(len(e['paths']) for e in entries)} paths")


if __name__ == "__main__":
    main()
