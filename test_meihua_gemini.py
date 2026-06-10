"""Gemini 梅花易数 测试集"""
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.path.insert(0, 'backend')
from divination.meihua import cast_by_number, analyze_tiyong, _number_to_gua, _num_to_yao, _get_yao_lines, _derive_gua_from_lines

PASS = "✅"; FAIL = "❌"
errors = 0

def assert_eq(label, got, exp):
    global errors
    ok = got == exp
    print(f"  {PASS if ok else FAIL} {label}: {got}")
    if not ok:
        print(f"      期望: {exp}")
        errors += 1

# ══════════ TC-01 ══════════
print("=" * 60)
print("  TC-01: 28/37/37 → 雷风恒 → 雷天大壮 → 泽天夬")
print("=" * 60)

r1 = cast_by_number(28, 37, 37)
g1 = r1.ben_gua
h1 = r1.hu_gua
b1 = r1.bian_gua

assert_eq("上卦编号(28%8=4震)", _number_to_gua(28), 4)
assert_eq("下卦编号(37%8=5巽)", _number_to_gua(37), 5)
assert_eq("本卦名", g1["name"], "雷风恒")
assert_eq("动爻(37%6=1=初爻)", r1.dong_yao, [1])

ty1 = analyze_tiyong(g1, r1.dong_yao)
assert_eq("体卦", ty1["ti"]["name"], "震")
assert_eq("用卦", ty1["yong"]["name"], "巽")

assert_eq("变卦名", b1["name"], "雷天大壮")
assert_eq("互卦名", h1["name"], "泽天夬")

# 互卦推演
lines1 = _get_yao_lines(4, 5)
vals1 = [l["value"] for l in lines1]
print(f"  爻线底→顶: {['阴' if v==0 else '阳' for v in vals1]} (预期: 阴阳阳阳阴阴)")
hx = _derive_gua_from_lines([lines1[1], lines1[2], lines1[3]])
hs = _derive_gua_from_lines([lines1[2], lines1[3], lines1[4]])
assert_eq("下互(阳阳阳→乾=1)", hx, 1)
assert_eq("上互(阳阳阴→兑=2)", hs, 2)

# ══════════ TC-02 ══════════
print("\n" + "=" * 60)
print("  TC-02: 16/24/42 → 整除边界 → 坤为地 → 山地剥 → 坤为地")
print("=" * 60)

r2 = cast_by_number(16, 24, 42)
g2 = r2.ben_gua

assert_eq("上卦(16%8=0→8坤)", _number_to_gua(16), 8)
assert_eq("下卦(24%8=0→8坤)", _number_to_gua(24), 8)
assert_eq("动爻(42%6=0→6上爻)", _num_to_yao(42), 6)
assert_eq("本卦名", g2["name"], "坤为地")
assert_eq("动爻位置", r2.dong_yao, [6])

ty2 = analyze_tiyong(g2, r2.dong_yao)
assert_eq("体卦(动在上卦→体下坤)", ty2["ti"]["name"], "坤")
assert_eq("用卦", ty2["yong"]["name"], "坤")

assert_eq("变卦名", r2.bian_gua["name"], "山地剥")
assert_eq("互卦名", r2.hu_gua["name"], "坤为地")

# ══════════ TC-03 ══════════
print("\n" + "=" * 60)
print("  TC-03: 7/14/21 → 山水蒙 → 山风蛊 → 地雷复")
print("=" * 60)

r3 = cast_by_number(7, 14, 21)
g3 = r3.ben_gua

assert_eq("上卦(7%8=7艮)", _number_to_gua(7), 7)
assert_eq("下卦(14%8=6坎)", _number_to_gua(14), 6)
assert_eq("本卦名", g3["name"], "山水蒙")
assert_eq("动爻(21%6=3)", r3.dong_yao, [3])

ty3 = analyze_tiyong(g3, r3.dong_yao)
assert_eq("体卦(动在下卦→体上艮)", ty3["ti"]["name"], "艮")
assert_eq("用卦", ty3["yong"]["name"], "坎")

assert_eq("变卦名", r3.bian_gua["name"], "山风蛊")

# 互卦推演
lines3 = _get_yao_lines(7, 6)
vals3 = [l["value"] for l in lines3]
print(f"  爻线底→顶: {['阴' if v==0 else '阳' for v in vals3]} (预期: 阴阳阴阴阴阳)")
hx3 = _derive_gua_from_lines([lines3[1], lines3[2], lines3[3]])
hs3 = _derive_gua_from_lines([lines3[2], lines3[3], lines3[4]])
assert_eq("下互(阳阴阴→震=4)", hx3, 4)
assert_eq("上互(阴阴阴→坤=8)", hs3, 8)
assert_eq("互卦名(上坤下震=地雷复)", r3.hu_gua["name"], "地雷复")

print("\n" + "=" * 60)
print(f"  错误总数: {errors}")
print("=" * 60)
