"""Rebuild an isolated copy and exercise HTTP resources and Node. No browser required."""
from __future__ import annotations
import argparse
from functools import partial
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import tempfile
from threading import Thread
from urllib.parse import urljoin
from urllib.request import build_opener, ProxyHandler

ROOT = Path(__file__).resolve().parents[1]
TESTS = ["tests/" + suite + ".test.mjs" for suite in ("core", "ai", "edge", "controller")]
SUPPORT = TESTS + ["package.json", "tests/stats.mjs", "assets/input/card-sheet.csv",
                   "assets/input/sample-state.json"]
MIME = {"index.html": {"text/html"}, "styles.css": {"text/css"}}
for filename in ("app", "core", "ai"):
    MIME["js/" + filename + ".js"] = {"text/javascript", "application/javascript"}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def resources(folder):
    # Bind loopback only, ephemeral port. Use the standard server's normal MIME types.
    handler = partial(Quiet, directory=str(folder))
    rows = {}
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, kwargs={"poll_interval": .04}, daemon=True)
        thread.start()
        try:
            origin = f"http://127.0.0.1:{server.server_port}/"
            client = build_opener(ProxyHandler({}))
            pending = ["index.html"]
            while pending:
                path = pending.pop()
                if path in rows:
                    continue
                require(path in MIME, "Unexpected dependency " + path)
                addr = origin + ("?seed=seed-1" if path == "index.html" else path)
                with client.open(addr, timeout=5) as r:
                    body = r.read()
                    mime = r.headers.get_content_type()
                    require(r.status == 200 and mime in MIME[path], f"{path}: {r.status} {mime}")
                    require(body == (folder / path).read_bytes(), "Content mismatch " + path)
                    rows[path] = {"status": r.status, "mime": mime, "bytes": len(body),
                                  "sha256": hashlib.sha256(body).hexdigest()}
                source = body.decode("utf-8")
                if path.endswith(".html"):
                    deps = re.findall(r'<(?:link\s+rel="stylesheet"|script\s+type="module")\s+(?:src|href)="([^"]+)"', source)
                else:
                    deps = re.findall(r'\bfrom\s+["\x27]([^"\x27]+)["\x27]', source)
                for dep in deps:
                    url = urljoin(addr, dep)
                    require(url.startswith(origin), "External dependency " + dep)
                    pending.append(url[len(origin):])
        finally:
            server.shutdown()
            thread.join(timeout=5)
    require(set(rows) == set(MIME), "The dependency graph must reach all five resources")
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--node", default="node", help="Node v22+ executable")
    parser.add_argument("--out", type=Path, help="new/empty external directory for JSON and TAP")
    args = parser.parse_args()
    if args.out:
        out = args.out.resolve()
        require(out != ROOT and ROOT not in out.parents, "Write outside this package")
        out.mkdir(parents=True, exist_ok=True)
        require(not any(out.iterdir()), "The output directory must be empty")
    with tempfile.TemporaryDirectory(prefix="starlight-") as temp:
        root = Path(temp)
        ref = root / "reference"
        shutil.copytree(ROOT / "reference", ref)
        files = {p.relative_to(ref).as_posix() for p in ref.rglob("*") if p.is_file()}
        require(files == set(MIME), "Expected exactly five static files")
        http = resources(ref)
        size = sum(v["bytes"] for v in http.values())
        require(size <= 80 * 1024, "Static size limit exceeded")
        for rel in SUPPORT:
            (root / rel).parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(ROOT / rel, root / rel)
        records = []

        def run(*args_list):
            env = os.environ.copy()
            for name in ("NODE_OPTIONS", "NODE_PATH", "FORCE_COLOR"):
                env.pop(name, None)
            r = subprocess.run([args.node, *args_list], cwd=root, timeout=90, env=env,
                               capture_output=True, text=True, encoding="utf-8")
            records.append({"command": "node " + " ".join(args_list), "exit": r.returncode})
            if r.returncode:
                raise RuntimeError((r.stdout + r.stderr)[-3500:])
            return r.stdout.replace(str(root), "<temp>").replace(root.as_uri(), "file:///<temp>")

        version = run("--version").strip()
        require(int(version.split(".")[0][1:]) >= 22, "Use Node v22 or newer")
        tap = run("--test", "--test-reporter=tap", *TESTS)
        counts = {k: int(v) for k, v in re.findall(r"^# (tests|pass|fail|skipped|cancelled|todo) (\d+)$", tap, re.M)}
        require(counts.get("pass", 0) >= 32 and counts.get("pass") == counts.get("tests")
                and counts.get("fail") == 0, "Expected at least 32 passing cases")
        stats = json.loads(run("tests/stats.mjs"))
        result = {"result": "PASS", "python": platform.python_version(), "node": version,
                  "scope": "loopback HTTP and Node only; no browser rendering",
                  "commands": records, "http": http, "bytes": size, "counts": counts, "stats": stats,
                  "supportSha256": {path: sha(root / path) for path in SUPPORT}}
        if args.out:
            (out / "tests.tap").write_text(tap, encoding="utf-8", newline="\n")
            (out / "clean.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n",
                                            encoding="utf-8", newline="\n")
        print(f"PASS {version} | HTTP {len(http)}/5, {size} bytes | Node {counts['pass']}/{counts['tests']}"
              f" | {stats['invariantSeeds']} replays, {stats['terminationSeeds']} termination runs")


if __name__ == "__main__":
    main()
