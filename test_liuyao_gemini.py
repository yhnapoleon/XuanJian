"""Gemini 六爻测试集"""
import sys, io, pprint
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.path.insert(0, 'backend')
from divination.liuyao import cast_liuyao

PASS = "✅"; FAIL = "❌"
errors = 0

# ══════════ TC-01: 乾为天 + 六兽 ══════════
print("=" * 60)
print("  TC-01: 纯静卦乾为天 + 六兽游移 (甲子日)")
print("=" * 60)
r1 = cast_liuyao("甲", "子", [7, 7, 7, 7, 7, 7])
g1 = r1.ben_gua
assertions = [
    ("卦名", g1["name"], "乾为天"),
    ("宫", g1["palace"], "乾"),
    ("五行", g1["wx"], "金"),
    ("世爻位置(1-based)", g1["shi_pos"], 6),
    ("应爻位置(1-based)", g1["ying_pos"], 3),
    ("地支", [l["dizhi"] for l in g1["lines"]], ["子","寅","辰","午","申","戌"]),
    ("六亲", [l["liuqin"] for l in g1["lines"]], ["子孙","妻财","父母","官鬼","兄弟","父母"]),
    ("六兽", [l["liushou"] for l in g1["lines"]], ["青龙","朱雀","勾陈","螣蛇","白虎","玄武"]),
    ("伏神(纯卦应空)", len(g1["fushen"]), 0),
]
for label, got, exp in assertions:
    ok = got == exp
    if not ok: errors += 1
    print(f"  {PASS if ok else FAIL} {label}: {got}")
    if not ok: print(f"      期望: {exp}")

# ══════════ TC-02: 天风姤 + 伏神 + 六兽 ══════════
print("\n" + "=" * 60)
print("  TC-02: 天风姤 + 伏神机制 + 六兽 (丙寅日)")
print("=" * 60)
r2 = cast_liuyao("丙", "寅", coin_values=[8, 7, 7, 7, 7, 7])
g2 = r2.ben_gua
assertions2 = [
    ("卦名", g2["name"], "天风姤"),
    ("宫", g2["palace"], "乾"),
    ("世爻", g2["shi_pos"], 1),
    ("应爻", g2["ying_pos"], 4),
    ("地支", [l["dizhi"] for l in g2["lines"]], ["丑","亥","酉","午","申","戌"]),
    ("六亲", [l["liuqin"] for l in g2["lines"]], ["父母","子孙","兄弟","官鬼","兄弟","父母"]),
    ("初爻六兽(应为朱雀)", g2["lines"][0]["liushou"], "朱雀"),
]
for label, got, exp in assertions2:
    ok = got == exp
    if not ok: errors += 1
    print(f"  {PASS if ok else FAIL} {label}: {got}")
    if not ok: print(f"      期望: {exp}")

# 伏神断言
print()
fs = r2.fushen
print(f"  伏神列表: {[f['liuqin'] for f in fs]}")
fs_ok = len(fs) == 1 and fs[0]["liuqin"] == "妻财" and fs[0]["dizhi"] == "寅" and fs[0]["from_position"] == 2
if fs_ok:
    print(f"  {PASS} 伏神: 妻财寅木, 从{fs[0]['from_position']}爻挂到{fs[0]['attach_to']}爻")
    # 检查挂载到安装行
    line2 = g2["lines"][1]
    fushen_attached = line2.get("fushen", {}).get("liuqin") == "妻财"
    print(f"  {PASS if fushen_attached else FAIL} 二爻下挂载伏神: {line2.get('fushen', '无')}")
    if not fushen_attached: errors += 1
else:
    print(f"  {FAIL} 伏神错误: len={len(fs)}, 期望=妻财寅木挂二爻")
    errors += 1

# 六兽完整断言
liushou6 = [l["liushou"] for l in g2["lines"]]
print(f"  六兽: {liushou6}")

# ══════════ TC-03: 地水师 → 坤为地(变卦六亲继承) ══════════
print("\n" + "=" * 60)
print("  TC-03: 地水师→坤为地 变卦六亲继承 (戊辰日)")
print("=" * 60)
r3 = cast_liuyao("戊", "辰", coin_values=[8, 9, 8, 8, 8, 8])
g3 = r3.ben_gua
bg = r3.bian_gua

assertions3a = [
    ("本卦名", g3["name"], "地水师"),
    ("本卦宫", g3["palace"], "坎"),
    ("本卦五行", g3["wx"], "水"),
    ("本地支", [l["dizhi"] for l in g3["lines"]], ["寅","辰","午","丑","亥","酉"]),
    ("本六亲", [l["liuqin"] for l in g3["lines"]], ["子孙","官鬼","妻财","官鬼","兄弟","父母"]),
]
for label, got, exp in assertions3a:
    ok = got == exp
    if not ok: errors += 1
    print(f"  {PASS if ok else FAIL} {label}: {got}")
    if not ok: print(f"      期望: {exp}")

print()
assertions3b = [
    ("变卦名", bg["name"], "坤为地"),
    ("变卦二爻地支", bg["lines"][1]["dizhi"], "巳"),
    ("变卦二爻六亲(应用本卦坎宫水克巳火=妻财)", bg["lines"][1]["liuqin"], "妻财"),
]
for label, got, exp in assertions3b:
    ok = got == exp
    if not ok: errors += 1
    print(f"  {PASS if ok else FAIL} {label}: {got}")
    if not ok: print(f"      期望: {exp}")
    
# 动爻详情
print(f"\n  动爻: {r3.moving_lines}")
line2 = r3.lines[1]
print(f"  二爻: {line2['type']}({line2['value']}) → {r3.bian_lines[1]['type']}({r3.bian_lines[1]['value']})")
print(f"  动变: 官鬼({g3['lines'][1]['dizhi']}) 动化 妻财({bg['lines'][1]['dizhi']})")

print("\n" + "=" * 60)
print(f"  错误总数: {errors}")
print("=" * 60)
