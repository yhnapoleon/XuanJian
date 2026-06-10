"""玄鉴 E2E 测试"""
import sys, json, urllib.request, time
from urllib.parse import quote

BASE = "http://127.0.0.1:9876/api"
PASS = 0; FAIL = 0; SID = None; HEX = None

def ok(name, fn):
    global PASS, FAIL
    try:
        fn()
        PASS += 1
        print(f"  [PASS] {name}")
    except Exception as e:
        FAIL += 1
        print(f"  [FAIL] {name}: {e}")

def get(path):
    r = urllib.request.Request(f"{BASE}{path}", headers={"Accept": "application/json"})
    with urllib.request.urlopen(r, timeout=15) as resp:
        return json.loads(resp.read())

def post(path, body):
    data = json.dumps(body, ensure_ascii=False).encode()
    r = urllib.request.Request(f"{BASE}{path}", data, {"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(r, timeout=30) as resp:
        raw = resp.read().decode()
        return raw if "text/event-stream" in resp.headers.get("Content-Type", "") else json.loads(raw)

# Tests
def t_health():
    assert get("/health")["status"] == "ok"

def t_cast():
    global SID, HEX
    r = post("/divination/cast", {
        "method": "meihua", "sub_method": "number",
        "params": {"num1": 7, "num2": 12, "num3": 5},
        "preferences": [{"dimension": "career", "weight": 0.5}],
    })
    assert r.get("session_id")
    assert r["hexagram"]["ben_gua"]["name"]
    SID = r["session_id"]; HEX = r["hexagram"]
    print(f"     gua: {r['hexagram']['ben_gua']['name']}, dong: {r['hexagram']['dong_yao']}")

def t_cast_time():
    assert post("/divination/cast", {"method": "meihua", "sub_method": "time"}).get("session_id")

def t_cast_random():
    assert post("/divination/cast", {"method": "meihua", "sub_method": "random"}).get("session_id")

def t_chat():
    assert SID and HEX
    raw = post("/chat/stream", {
        "session_id": SID, "message": u"\u8bf7\u89e3\u8bfb\u4e8b\u4e1a\u53d1\u5c55",
        "hexagram": HEX, "preferences": [{"dimension": "career", "weight": 0.7}],
    })
    tokens = [l for l in raw.split("\n") if """token""" in l]
    assert len(tokens) > 0, f"no tokens: {raw[:200]}"
    assert "[DONE]" in raw, "no DONE"
    print(f"     tokens: {len(tokens)}")

def t_library():
    r = get("/library/search?q=" + quote(u"\u4e7e\u4e3a\u5929"))  # utf-8 safe
    assert isinstance(r, dict)

def t_history():
    r = get("/history/sessions")
    assert isinstance(r, list)
    print(f"     records: {len(r)}")

def t_history_detail():
    sessions = get("/history/sessions")
    if sessions:
        detail = get(f"/history/session/{sessions[0]['id']}")
        assert detail.get("id") == sessions[0]["id"]

def t_prefs():
    r = post("/divination/cast", {
        "method": "meihua", "sub_method": "number",
        "params": {"num1": 3, "num2": 8, "num3": 6},
        "preferences": [{"dimension": "wealth", "weight": 0.5}],
    })
    assert r.get("session_id")

if __name__ == "__main__":
    print("=== XuanJian E2E ===\n")
    for n, f in [
        ("Health", t_health), ("Cast-Number", t_cast),
        ("Cast-Time", t_cast_time), ("Cast-Random", t_cast_random),
        ("Chat-SSE", t_chat), ("Library", t_library),
        ("History-List", t_history), ("History-Detail", t_history_detail),
        ("Preferences", t_prefs),
    ]:
        ok(n, f)
    print(f"\n{'='*40}")
    print(f"Result: {PASS}/{PASS+FAIL} passed, {FAIL} failed")
    sys.exit(0 if FAIL == 0 else 1)
