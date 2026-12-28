#!/usr/bin/env python3
"""Regenerate MANIFEST.sha256 after intentional source/evidence changes.

From the package root:
    python -X utf8 tools/make_manifest.py

The manifest covers all shipped files except itself, .git internals, Python caches,
and the verifier's own output log (which is generated after the manifest).
"""
from __future__ import annotations

import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED_DIRS = {".git", "__pycache__", ".pytest_cache"}
EXCLUDED_FILES = {"MANIFEST.sha256", "docs/raw/verify-bundle.txt"}


def files_to_cover():
    for path in sorted(ROOT.rglob("*"), key=lambda p: p.relative_to(ROOT).as_posix()):
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT).as_posix()
        parts = rel.split("/")
        if any(part in EXCLUDED_DIRS for part in parts):
            continue
        if rel in EXCLUDED_FILES:
            continue
        yield path, rel


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    rows = [f"{digest(path)}  {rel}" for path, rel in files_to_cover()]
    (ROOT / "MANIFEST.sha256").write_bytes(("\n".join(rows) + "\n").encode("utf-8"))
    print(f"wrote MANIFEST.sha256: {len(rows)} files")


if __name__ == "__main__":
    main()
