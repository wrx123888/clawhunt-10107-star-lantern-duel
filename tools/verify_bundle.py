#!/usr/bin/env python3
"""Offline structural + provenance verifier for PIK10107 Star-Lantern-Duel.

From the package root:
    python -X utf8 tools/verify_bundle.py
    python -X utf8 tools/verify_bundle.py --structure

Only the Python standard library, local files and no network. Exit code 0 iff all
checks pass. This is an internal evidence audit, not ClawHunt's acceptance result.
"""
from __future__ import annotations

import argparse
from html.parser import HTMLParser
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED_DIRS = {".git", "__pycache__", ".pytest_cache"}
EXCLUDED_FILES = {"MANIFEST.sha256"}
REFERENCE_FILES = {"index.html", "styles.css", "js/core.js", "js/ai.js", "js/app.js"}
REQUIRED = [
    "README.md", "task.md", "rubric.md", "acceptance-matrix.md", "LICENSE", "SOURCES.md",
    "evidence-index.json", "MANIFEST.sha256", "package.json", ".gitignore",
    "reference/index.html", "reference/styles.css", "reference/js/core.js",
    "reference/js/ai.js", "reference/js/app.js",
    "docs/reference-guide.md", "docs/design-revisions.md", "docs/ai-development-trace.md",
    "docs/verification.md", "review/scores.json", "review/report.md",
    "tools/make_manifest.py", "tools/verify_bundle.py", "tools/make_evidence_index.py",
    "docs/raw/node-tests.txt", "docs/raw/node-tests-node22.txt", "docs/raw/ui-smoke.json",
    "docs/raw/ai-invariants.json",
    "docs/raw/screenshots/01-start.png", "docs/raw/screenshots/02-rules.png",
    "docs/raw/screenshots/03-opening-seed-1.png", "docs/raw/screenshots/04-mid-duel.png",
    "docs/raw/screenshots/05-victory.png", "docs/raw/screenshots/06-defeat.png",
    "docs/raw/screenshots/07-mobile.png",
    "starter/index.html", "starter/styles.css", "starter/README.md",
    "starter/js/core.js", "starter/js/ai.js", "starter/js/app.js",
    "tests/core.test.mjs", "tests/ai.test.mjs", "tests/stats.mjs", "tests/ui_smoke.py",
]


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def files_to_cover():
    for path in sorted(ROOT.rglob("*"), key=lambda p: p.relative_to(ROOT).as_posix()):
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT).as_posix()
        if any(part in EXCLUDED_DIRS for part in rel.split("/")):
            continue
        if rel in EXCLUDED_FILES:
            continue
        yield path, rel


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--structure", action="store_true", help="include the explicit four-piece structure check")
    parser.parse_args()
    failures: list[str] = []
    checks = 0

    def check(condition: bool, message: str) -> None:
        nonlocal checks
        checks += 1
        if not condition:
            failures.append(message)
            print(f"[FAIL] {message}")

    print("PIK10107 offline bundle verifier — internal evidence audit only")
    manifest_path = ROOT / "MANIFEST.sha256"
    check(manifest_path.is_file(), "MANIFEST.sha256 exists")
    entries: dict[str, str] = {}
    if manifest_path.is_file():
        for i, line in enumerate(manifest_path.read_text(encoding="utf-8").splitlines(), 1):
            m = re.fullmatch(r"([0-9a-f]{64})  (.+)", line)
            check(m is not None, f"manifest line {i} has sha256 + two spaces + path")
            if m:
                check(m.group(2) not in entries, f"manifest path unique: {m.group(2)}")
                entries[m.group(2)] = m.group(1)
    actual = {rel: path for path, rel in files_to_cover()}
    check(set(entries) == set(actual), "manifest and actual package file sets are identical")
    missing_manifest = sorted(set(actual) - set(entries))
    extra_manifest = sorted(set(entries) - set(actual))
    check(not missing_manifest, f"no unmanifested files ({missing_manifest[:3]})")
    check(not extra_manifest, f"no missing manifest entries ({extra_manifest[:3]})")
    for rel in sorted(set(entries) & set(actual)):
        check(digest(actual[rel]) == entries[rel], f"sha256 matches: {rel}")

    for rel in REQUIRED:
        check((ROOT / rel).is_file(), f"required file exists: {rel}")

    # Four-piece structure (C01). Explicit --structure is accepted for compatibility.
    for required_prefix in ("assets/input/commission.md", "assets/input/card-sheet.csv",
                            "assets/input/wireframe.svg", "assets/input/deck-and-states.md",
                            "assets/input/playtest-notes.md", "assets/input/sample-state.json",
                            "assets/input/README.md", "review/scores.json"):
        check((ROOT / required_prefix).is_file(), f"structure file: {required_prefix}")
    ref_dir = ROOT / "reference"
    ref_actual = {p.relative_to(ref_dir).as_posix() for p in ref_dir.rglob("*") if p.is_file()}
    check(ref_actual == REFERENCE_FILES, "reference/ contains exactly the five static files")
    check(ref_actual.isdisjoint({"README.md"}), "no sixth README file inside reference/")
    ref_bytes = sum((ref_dir / p).stat().st_size for p in REFERENCE_FILES)
    check(ref_bytes <= 80 * 1024, f"reference/ total {ref_bytes} bytes <= 80 KiB")
    print(f"reference files={len(ref_actual)} bytes={ref_bytes}")

    # Require complete, current claims independent of a regenerated manifest.
    src = (ROOT / "SOURCES.md").read_text(encoding="utf-8")
    matches = re.findall(r"^\| `([^`]+)` \| .*? \| .*? \| `([a-f0-9]{64})` \|$", src, re.M)
    rows = dict(matches)
    check(len(rows) == len(matches) and set(rows) == set(actual) - {"SOURCES.md"}, "unique source row for every file")
    for rel, hexdigest in rows.items():
        check(entries.get(rel) == hexdigest, f"source table digest: {rel}")
    for marker in ("MIT License", "CC0 1.0", "train on"):
        check(marker in (ROOT / "LICENSE").read_text(encoding="utf-8"), f"license text includes {marker}")
    rubric = (ROOT / "rubric.md").read_text(encoding="utf-8")
    for group, n, total in [("F", 11, 40), ("V", 6, 25), ("Q", 6, 20), ("C", 4, 15)]:
        pts = re.findall(r"^\| (" + group + r"\d+)[^|]*\| (\d+)", rubric, re.M)
        check([key for key, value in pts] == [f"{group}{i:02}" for i in range(1, n+1)]
              and sum(int(value) for key, value in pts) == total, f"rubric counts and weights: {group}")
    # Evidence index paths and hashes must match even if a manifest is rebuilt.
    ev_path = ROOT / "evidence-index.json"
    ev = json.loads(ev_path.read_text(encoding="utf-8")) if ev_path.is_file() else {}
    check(isinstance(ev.get("entries"), list) and len(ev["entries"]) >= 20, "evidence index has >=20 entries")
    labels = [row["id"] for row in ev.get("entries", [])]
    check(len(labels) == len(set(labels)) and {"EV-CLEAN","EV-N22","EV-N26","EV-ROUNDS"}.issubset(labels), "evidence IDs")
    for entry in ev.get("entries", []):
        paths = entry.get("paths", [])
        expected = set(paths) - {"SOURCES.md", "MANIFEST.sha256"}
        hashes = entry.get("sha256", {})
        check(bool(paths) and set(hashes) == expected, f"index coverage {entry['id']}")
        for rel in paths:
            check(rel in actual or rel == "MANIFEST.sha256", f"evidence path exists: {rel}")
            if rel in expected:
                check(hashes.get(rel) == entries.get(rel), f"index hash matches: {rel}")

    for name in ("node22", "node26"):
        folder = ROOT / "docs" / "raw" / "recheck-20270102" / name
        record = json.loads((folder / "clean.json").read_text(encoding="utf-8"))
        tap = (folder / "tests.tap").read_text(encoding="utf-8")
        check(record["node"].startswith("v"+name[4:]+".") and record["result"] == "PASS", name + " clean run")
        check(len(record["commands"]) == 3 and all(r["exit"] == 0 for r in record["commands"]), name + " exits")
        counts = record["counts"]
        check(counts["pass"] == counts["tests"] >= 32 and counts["fail"] == 0, name + " test results")
        check(all(f"# {key} {counts[key]}\n" in tap for key in ["tests","pass","fail"]), name + " TAP totals")
        check(set(record["http"]) == REFERENCE_FILES and record["bytes"] == ref_bytes, name + " resources")
        for rel, row in record["http"].items():
            check(row["status"] == 200 and row["sha256"] == entries.get("reference/"+rel)
                  and row["bytes"] == (ref_dir/rel).stat().st_size, name + " response " + rel)
        check(set(record["supportSha256"]) == {"package.json", "assets/input/sample-state.json", "assets/input/card-sheet.csv",
              "tests/core.test.mjs", "tests/ai.test.mjs", "tests/edge.test.mjs", "tests/controller.test.mjs", "tests/stats.mjs"},
              name + " input set")
        for rel, h in record["supportSha256"].items():
            check(h == entries.get(rel), name + " input " + rel)
        stats = record["stats"]
        check(stats["invariantSeeds"] == sum(stats["outcomes"].values()) == 24
              and sum(v > 0 for v in stats["outcomes"].values()) >= 2, name + " Q03 invariants")
        check(stats["terminationSeeds"] == sum(stats["endReasons"].values()) == 120
              and 1 <= stats["minTurns"] <= stats["maxTurns"] <= 24, name + " Q03 termination")
    rounds = json.loads((ROOT / "docs/raw/recheck-20270102/rounds.json").read_text(encoding="utf-8"))
    check(len(rounds) == 2, "both fixed-input matches present")
    for game, expected_end in zip(rounds, [("seed-1", 6, 5, "you", 11, 0), ("PIK10107", 17, 10, "rival", 0, 3)]):
        final = game["final"]
        check((game["seed"], len(game["steps"]), final["turn"], final["winner"],
               final["you"]["hp"], final["rival"]["hp"]) == expected_end, "fixed-input final: " + game["seed"])
        check(game["input"] == [s["key"] for s in game["steps"]] and final == game["steps"][-1]["after"]
              and final["endReason"] == "ko", "complete input trace: " + game["seed"])
        check(all((s["key"] == "E" and isinstance(s["reply"], list)) or
                  (isinstance(s["key"], int) and 1 <= s["key"] <= len(s["hand"])
                   and s["play"]["id"] == s["hand"][s["key"] - 1]) for s in game["steps"]),
              "hand positions: " + game["seed"])

    # Structural checks only. They do not exercise a layout engine or replace Q02.
    class StaticMarkup(HTMLParser):
        def __init__(self):
            super().__init__()
            self.nodes = []

        def handle_starttag(self, tag, attrs):
            self.nodes.append((tag, dict(attrs)))

    page = StaticMarkup()
    page.feed((ref_dir / "index.html").read_text(encoding="utf-8"))
    page.close()
    ids = [attrs["id"] for _, attrs in page.nodes if "id" in attrs]
    check(len(ids) == len(set(ids)) and len(ids) > 0, "unique HTML IDs")
    app = (ref_dir / "js/app.js").read_text(encoding="utf-8")
    wanted = set(re.findall(r'\$\("([^"]+)"\)', app))
    suffixes = re.findall(r'\$\(`\$\{prefix\}-(.*?)`\)', app)
    prefixes = re.findall(r'setMeter\("[^"]+", "([^"]+)"\)', app)
    wanted.update(prefix + "-" + suffix for prefix in prefixes for suffix in suffixes)
    check(set(prefixes) == {"your", "rival"} and len(suffixes) == 8 and len(wanted) >= 40
          and wanted.issubset(ids), "controller HTML targets including both meters")
    dialogs = {attrs["id"] for tag, attrs in page.nodes if tag == "dialog"}
    check(dialogs == {"rules-dialog", "result-dialog"} ==
          {a["data-close"] for t, a in page.nodes if t == "button" and "data-close" in a},
          "rules and result close targets")
    check(any(t == "meta" and a.get("name") == "viewport" and "width=device-width" in a.get("content", "")
              for t, a in page.nodes), "mobile viewport metadata")
    css = (ref_dir / "styles.css").read_text(encoding="utf-8")
    check(all(q in css for q in ("max-width: 1050px", "max-width: 700px", "prefers-reduced-motion: reduce")),
          "responsive and reduced motion CSS rules present")

    ui = json.loads((ROOT / "docs/raw/ui-smoke.json").read_text(encoding="utf-8"))
    check(len(ui["checks"]) >= 24 and all(c["ok"] for c in ui["checks"]) and not ui["console_errors"]
          and not ui["page_errors"] and len(ui["screenshots"]) == 7, "historical UI record")

    # No credentials or personal account artefacts in shipped text files.
    secret_patterns = [
        r"ghp_[A-Za-z0-9]{20,}", r"cph_[0-9a-f]{20,}", r"sk-[A-Za-z0-9]{20,}",
        r"AKIA[0-9A-Z]{16}", r"-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----",
        r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", r"88888888wrx",
        r"Administrator\\Documents",
    ]
    text_ext = {".md", ".txt", ".json", ".js", ".mjs", ".py", ".html", ".css", ".svg", ".csv"}
    for path in ROOT.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in text_ext:
            continue
        rel = path.relative_to(ROOT).as_posix()
        if any(part in EXCLUDED_DIRS for part in rel.split("/")):
            continue
        # This file contains the detection patterns themselves, not credentials.
        if rel == "tools/verify_bundle.py":
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        for pat in secret_patterns:
            if re.search(pat, text):
                check(False, f"credential/private pattern {pat} in {rel}")
    check(True, "secret/email scan executed")

    # Local-only reference resources (allow inline SVG namespace, not a fetch).
    for rel in ("reference/index.html", "reference/styles.css", "reference/js/core.js",
                "reference/js/ai.js", "reference/js/app.js"):
        text = (ROOT / rel).read_text(encoding="utf-8")
        urls = [u for u in re.findall(r"https?://[^\s\"'<>)]+", text) if "www.w3.org" not in u]
        check(not urls, f"no remote URL in {rel}: {urls[:2]}")

    # Reference purity and validation markers.
    core = (ROOT / "reference/js/core.js").read_text(encoding="utf-8")
    ai = (ROOT / "reference/js/ai.js").read_text(encoding="utf-8")
    def code_only(text: str) -> str:
        # Remove comments so explanatory phrases such as "No Math.random" do not
        # count as use of the API; any actual use in code still fails the check.
        text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
        return re.sub(r"//[^\n]*", "", text)
    for label, text in (("core", core), ("ai", ai)):
        code = code_only(text)
        for bad in ("Math.random", "Date.now", "performance.now", "setTimeout", "setInterval", "document.", "window."):
            check(bad not in code, f"{label} avoids non-deterministic/DOM API: {bad}")
    stats = json.loads((ROOT / "docs/raw/ai-invariants.json").read_text(encoding="utf-8"))
    check(stats.get("invariantSeeds") == 24 and stats.get("terminationSeeds") == 120, "invariant seed counts recorded")
    check(stats.get("minTurns", 0) >= 1 and stats.get("maxTurns", 999) <= 24, "termination turns within cap")
    check(stats.get("outcomes", {}).get("you", 0) + stats.get("outcomes", {}).get("rival", 0) + stats.get("outcomes", {}).get("draw", 0) == 24, "24 invariant games counted")
    check(sum(stats.get("endReasons", {}).values()) == 120, "120 termination reasons counted")
    ui_text = (ROOT / "docs/raw/ui-smoke.json").read_text(encoding="utf-8")
    check('"result": "PASS"' in ui_text.replace("\\u0022", '"') or '"result":"PASS"' in ui_text.replace(" ", ""), "ui smoke result PASS")
    node22 = (ROOT / "docs/raw/node-tests-node22.txt").read_text(encoding="utf-8")
    node26 = (ROOT / "docs/raw/node-tests.txt").read_text(encoding="utf-8")
    for label, text in (("node22", node22), ("node26", node26)):
        check("# pass 22" in text or "ℹ pass 22" in text, f"{label} has 22 passes")
        check("# fail 0" in text or "ℹ fail 0" in text, f"{label} has zero failures")
        check("EXIT_CODE: 0" in text, f"{label} exit code recorded as 0")

    if failures:
        print(f"\nRESULT: FAIL — {len(failures)} failure(s) / {checks} checks")
        return 1
    print(f"\nRESULT: PASS — all {checks} checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
