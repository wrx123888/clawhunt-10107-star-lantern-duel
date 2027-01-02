"""Real-Chrome UI smoke test for PIK10107 星灯牌局.

Requires Python 3.12+, playwright, and a local Chrome installation.
Start `python -m http.server 8765 --bind 127.0.0.1 --directory reference`,
then run `python tests/ui_smoke.py` (temporary output) or pass --out NEW_DIR.
"""

from __future__ import annotations

import argparse
import tempfile
import datetime as dt
import json
import os
import time
from pathlib import Path
from urllib.parse import quote


ROOT = Path(__file__).resolve().parents[1]
LOCAL_HOST = os.environ.get("STARLANTERN_HOST", "127.0.0.1")
LOCAL_PORT = os.environ.get("STARLANTERN_PORT", "8765")
BASE = os.environ.get("STARLANTERN_URL", f"http://{LOCAL_HOST}:{LOCAL_PORT}").rstrip("/")
CHROME = os.environ.get(
    "CHROME_PATH", r"C:\Program Files\Google\Chrome\Application\chrome.exe"
)
# On some Windows hosts a security-product policy injects its own script into
# every Chrome page. Those requests are neither made by the game nor under its
# control; keep them visible in the report but out of the game's local-only
# request assertion. Any other external URL still fails the check.
ENDPOINT_INJECTION_MARKER = "gc.kis.v2.scr.kaspersky-labs.com"


def state(page):
    return page.evaluate("window.__starLantern.getState()")


def ai_choice(page):
    return page.evaluate(
        """async () => {
          const ai = await import('./js/ai.js');
          return ai.chooseAction(window.__starLantern.getState(), 'you');
        }"""
    )


def wait_player_ready(page, timeout=8000):
    page.wait_for_function(
        """() => {
          const s = window.__starLantern.getState();
          return s.winner !== null || (!window.__starLantern.isBusy() && s.active === 'you');
        }""",
        timeout=timeout,
    )


def play_to_end(page):
    """Play a complete match through the actual UI: cards by click; one end-turn by keyboard."""
    seen = {}
    used_keyboard_end = False
    used_keyboard_card = False
    for _ in range(200):
        s = state(page)
        if s["winner"] is not None:
            break
        if s["active"] == "you":
            choice = ai_choice(page)
            if choice is None:
                if not used_keyboard_end:
                    page.keyboard.press("e")
                    used_keyboard_end = True
                else:
                    page.locator("#end-turn").click()
                page.wait_for_timeout(40)
                assert page.locator("#end-turn").is_disabled(), "end turn stays disabled while the rival thinks"
                wait_player_ready(page)
            else:
                card = page.locator(f'#hand .card[data-index="{choice}"]')
                if not used_keyboard_card:
                    page.keyboard.press("0" if choice == 9 else str(choice + 1))
                    used_keyboard_card = True
                else:
                    card.click()
                page.wait_for_timeout(25)
                s2 = state(page)
                assert s2["playedThisTurn"] == s["playedThisTurn"] + 1
                if s2["winner"] is not None:
                    break
        else:
            wait_player_ready(page)

    final = state(page)
    assert final["winner"] in ("you", "rival", "draw"), f"game did not finish: {final['turn']}"
    assert page.locator("#result-dialog").get_attribute("open") is not None, "result dialog should open"
    return final


def check(condition, message, name, detail=None, checks=None):
    if not condition:
        raise AssertionError(f"{name}: {message}; detail={detail!r}")
    if checks is not None:
        checks.append({"name": name, "ok": True, "detail": detail or message})


def output_dir(path=None):
    target = Path(path).expanduser().resolve() if path else Path(tempfile.mkdtemp(prefix="starlight-ui-")).resolve()
    if target == ROOT or ROOT in target.parents:
        raise ValueError("Use a new directory outside the package to preserve evidence")
    target.mkdir(parents=True, exist_ok=True)
    if any(target.iterdir()):
        raise ValueError("Output directory must be empty")
    return target


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", help="empty output directory outside the package")
    out = output_dir(parser.parse_args().out)
    SHOTS = out / "screenshots"
    REPORT = out / "ui-smoke.json"
    SHOTS.mkdir()
    print("UI evidence directory:", out, flush=True)
    from playwright.sync_api import sync_playwright
    checks = []
    page_errors = []
    console_errors = []
    console_warnings = []
    requests = set()
    screenshots = []

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--disable-extensions"],
        )
        context = browser.new_context(
            viewport={"width": 1440, "height": 1040},
            device_scale_factor=1,
            locale="zh-CN",
            color_scheme="dark",
        )
        page = context.new_page()
        page.on("pageerror", lambda exc: page_errors.append(str(exc)))
        page.on(
            "console",
            lambda msg: (
                console_errors.append(msg.text)
                if msg.type == "error"
                else console_warnings.append(msg.text)
                if msg.type == "warning"
                else None
            ),
        )
        page.on("request", lambda req: requests.add(req.url.split("?")[0]))

        page.goto(BASE + "/?seed=PIK10107", wait_until="networkidle")
        page.wait_for_function("window.__starLantern && window.__starLantern.getState()")
        page.wait_for_selector("#hand .card")
        s0 = state(page)

        check(s0["seed"] == "PIK10107" and s0["active"] == "you" and s0["turn"] == 1,
              "default seed starts on turn 1 with the player active", "initial-state", {"seed": s0["seed"], "turn": s0["turn"]}, checks)
        check(page.locator("#hand .card").count() == 5 and page.locator("#rival-hand .card-back").count() == 4,
              "five cards in hand, four card backs for rival", "initial-deal", None, checks)
        check(page.locator("#turn-title").inner_text() == "轮到你出牌",
              "turn banner is visible", "turn-banner", None, checks)
        check(page.locator("#your-hp").inner_text() == "30" and page.locator("#rival-hp").inner_text() == "30",
              "both health values are 30", "initial-hp", None, checks)
        page.screenshot(path=str(SHOTS / "01-start.png"), full_page=False)
        screenshots.append(str((SHOTS / "01-start.png").relative_to(out)).replace("\\", "/"))

        # Rules dialog
        page.locator("#rules-open").click()
        page.wait_for_selector("#rules-dialog[open]")
        check(page.locator("#rules-cards .rule-card-line").count() == 10,
              "rules dialog renders all ten cards", "rules-dialog", None, checks)
        page.screenshot(path=str(SHOTS / "02-rules.png"), full_page=False)
        screenshots.append(str((SHOTS / "02-rules.png").relative_to(out)).replace("\\", "/"))
        page.locator('[data-close="rules-dialog"]').click()
        check(page.locator("#rules-dialog").get_attribute("open") is None, "rules dialog closes", "rules-close", None, checks)

        # A full, deterministic victory for the player (both sides pick via the one-ply AI).
        page.goto(BASE + "/?seed=seed-1", wait_until="networkidle")
        page.wait_for_function("window.__starLantern && window.__starLantern.getState()")
        page.wait_for_selector("#hand .card")
        page.screenshot(path=str(SHOTS / "03-opening-seed-1.png"), full_page=False)
        screenshots.append(str((SHOTS / "03-opening-seed-1.png").relative_to(out)).replace("\\", "/"))
        # Take a screenshot after the first legal play, before ending the turn.
        first_choice = ai_choice(page)
        if first_choice is not None:
            page.locator(f'#hand .card[data-index="{first_choice}"]').click()
            page.wait_for_timeout(80)
            page.screenshot(path=str(SHOTS / "04-mid-duel.png"), full_page=False)
            screenshots.append(str((SHOTS / "04-mid-duel.png").relative_to(out)).replace("\\", "/"))
        final = play_to_end(page)
        check(final["winner"] == "you", "seed-1 finishes in a player victory via the real UI", "victory", {"turn": final["turn"], "hp": [final["players"]["you"]["hp"], final["players"]["rival"]["hp"]]}, checks)
        check(page.locator("#result-title").inner_text() == "胜利", "victory dialog shows 胜利", "victory-title", None, checks)
        check(page.locator("#result-stats dd").count() == 6, "result dialog contains six stats", "victory-stats", None, checks)
        page.screenshot(path=str(SHOTS / "05-victory.png"), full_page=False)
        screenshots.append(str((SHOTS / "05-victory.png").relative_to(out)).replace("\\", "/"))
        check(page.locator("#log-list li").count() > 0, "battle log has entries", "battle-log", None, checks)
        check(page.locator("#log-list li").last.inner_text().strip() != "", "last log entry has text", "battle-log-last", None, checks)

        # Rematch reuses the seed and resets the game.
        page.locator("#rematch").click()
        page.wait_for_timeout(100)
        after_rematch = state(page)
        check(after_rematch["winner"] is None and after_rematch["turn"] == 1 and after_rematch["seed"] == "seed-1",
              "rematch resets turn one with the same seed", "rematch", {"seed": after_rematch["seed"]}, checks)
        check(page.locator("#result-dialog").get_attribute("open") is None, "rematch closes the result dialog", "rematch-dialog", None, checks)

        # New seed input: fill, click new-game, reset to a fresh state.
        page.locator("#seed-input").fill("ui-smoke-new")
        page.locator("#new-game").click()
        page.wait_for_timeout(80)
        snew = state(page)
        check(snew["seed"] == "ui-smoke-new" and snew["turn"] == 1 and snew["winner"] is None,
              "new-game input starts a fresh deterministic game", "new-game", {"seed": snew["seed"]}, checks)

        # Keyboard digit for a card and E for end-turn; ensure the rival responds through its timer.
        kchoice = ai_choice(page)
        if kchoice is not None:
            page.keyboard.press("0" if kchoice == 9 else str(kchoice + 1))
            page.wait_for_timeout(40)
            sk = state(page)
            check(sk["playedThisTurn"] == snew["playedThisTurn"] + 1, "keyboard digit plays the chosen card", "keyboard-card", {"played": sk["playedThisTurn"]}, checks)
        page.keyboard.press("e")
        page.wait_for_timeout(30)
        sbusy = state(page)
        check(sbusy["active"] == "rival", "E ends the turn and switches active side", "keyboard-end-turn", {"active": sbusy["active"]}, checks)
        check(page.locator("#end-turn").is_disabled(), "end-turn is disabled while the AI acts", "ai-locked", None, checks)
        wait_player_ready(page)
        safter = state(page)
        check(safter["winner"] is not None or safter["active"] == "you",
              "rival completes its turn and control comes back", "ai-return", {"turn": safter["turn"], "winner": safter["winner"]}, checks)

        # A second full match without AI advice on our side? Use a fresh page with a known loss seed.
        # The default seed under the same one-ply policy is a rival win: verify that the defeat/draw result path also opens.
        page.goto(BASE + "/?seed=PIK10107", wait_until="networkidle")
        page.wait_for_function("window.__starLantern && window.__starLantern.getState()")
        page.wait_for_selector("#hand .card")
        final2 = play_to_end(page)
        check(final2["winner"] in ("rival", "draw"), "default seed reaches non-victory end path too", "defeat-path", {"winner": final2["winner"], "turn": final2["turn"]}, checks)
        check(page.locator("#result-dialog").get_attribute("open") is not None, "defeat/draw dialog opens", "defeat-dialog", None, checks)
        page.screenshot(path=str(SHOTS / "06-defeat.png"), full_page=False)
        screenshots.append(str((SHOTS / "06-defeat.png").relative_to(out)).replace("\\", "/"))

        # Mobile layout, no horizontal overflow.
        mobile = context.new_page()
        mobile.set_viewport_size({"width": 390, "height": 844})
        mobile.goto(BASE + "/?seed=PIK10107", wait_until="networkidle")
        mobile.wait_for_function("window.__starLantern && window.__starLantern.getState()")
        mobile.wait_for_selector("#hand .card")
        overflow = mobile.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check(overflow <= 1, "mobile layout has no horizontal overflow", "mobile-overflow", {"overflow": overflow}, checks)
        mobile.screenshot(path=str(SHOTS / "07-mobile.png"), full_page=True)
        screenshots.append(str((SHOTS / "07-mobile.png").relative_to(out)).replace("\\", "/"))
        mobile.close()

        # local-only requests (data: URLs are not network requests and do not appear in request events).
        injected = sorted(u for u in requests if ENDPOINT_INJECTION_MARKER in u)
        ext = sorted(u for u in requests if u and not u.startswith(BASE) and u not in injected)
        check(not ext, "all page requests are local to the test server apart from known security-software injection", "local-only", {"external_unexpected": ext, "injected_count": len(injected)}, checks)

        context.close()
        browser.close()

    check(page_errors == [], "no uncaught page errors", "page-errors", {"errors": page_errors}, checks)
    check(console_errors == [], "no console errors", "console-errors", {"errors": console_errors}, checks)

    report = {
        "verified_at": dt.datetime.now().astimezone().isoformat(),
        # The origin is intentionally kept out of the persisted report: local
        # loopback URLs in a delivery can be mistaken for undeliverable links.
        "url": "local loopback test server (origin omitted)",
        "chrome": CHROME,
        "viewport": "1440x1040 desktop; 390x844 mobile",
        "checks": checks,
        "console_errors": console_errors,
        "console_warnings": console_warnings,
        "page_errors": page_errors,
        "requests": sorted((u[len(BASE):] or "/") for u in requests if u.startswith(BASE)),
        "screenshots": screenshots,
        "result": "PASS",
        "local_server_note": "All requests went to the local loopback test server; paths only in this report.",
        "environment_injected_requests": {
            "count": len(injected),
            "note": "Requests injected by an installed security-product browser endpoint (not issued by game code); excluded from the game's local-only assertion.",
        },
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8", newline="\n")
    print(json.dumps({"result": "PASS", "checks": len(checks), "screenshots": screenshots, "console_warnings": console_warnings, "requests": report["requests"]}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
