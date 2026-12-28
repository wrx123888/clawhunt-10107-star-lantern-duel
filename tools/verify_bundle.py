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
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED_DIRS = {".git", "__pycache__", ".pytest_cache"}
EXCLUDED_FILES = {"MANIFEST.sha256", "docs/raw/verify-bundle.txt"}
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

    # Evidence index paths must all exist.
    ev_path = ROOT / "evidence-index.json"
    ev = json.loads(ev_path.read_text(encoding="utf-8")) if ev_path.is_file() else {}
    check(isinstance(ev.get("entries"), list) and len(ev["entries"]) >= 20, "evidence index has >=20 entries")
    for entry in ev.get("entries", []):
        for rel in entry.get("paths", []):
            target = ROOT / rel
            check(target.exists(), f"evidence path exists: {rel}")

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
