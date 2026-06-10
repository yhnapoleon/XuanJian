"""
八字引擎精确测试 — 12个核心用例
对照用户提供的精确预期值逐一验证
"""
import sys, os, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from divination.bazi import calc_bazi, TIAN_GAN, DI_ZHI, WU_XING, GAN_YIN, DZ_YIN

PASS = "✅"
FAIL = "❌"

def check(test_id, desc, result, expectations):
    """验证排盘结果"""
    yp = result["year_pillar"]
    mp = result["month_pillar"]
    dp = result["day_pillar"]
    hp = result["hour_pillar"]
    
    got = {
        "年": yp["gan"] + yp["zhi"],
        "月": mp["gan"] + mp["zhi"],
        "日": dp["gan"] + dp["zhi"],
        "时": hp["gan"] + hp["zhi"],
    }
    
    errors = []
    for col in ["年", "月", "日", "时"]:
        exp = expectations.get(col)
        if exp and got[col] != exp:
            errors.append(f"{col}:{got[col]}≠{exp}")
    
    if errors:
        print(f"  {FAIL} {test_id} | {desc}")
        for e in errors:
            print(f"     {e}")
        print(f"     完整四柱: {got['年']} {got['月']} {got['日']} {got['时']}")
        if expectations:
            exp_str = " ".join(expectations.get(c, "?") for c in ["年","月","日","时"])
            print(f"     期望四柱: {exp_str}")
        return False
    else:
        print(f"  {PASS} {test_id} | {desc} → {got['年']} {got['月']} {got['日']} {got['时']}")
        return True


def check_shishen(test_id, result, expected_table):
    """验证十神映射"""
    pillars = result["pillars"]
    cols = ["年柱", "月柱", "日柱", "时柱"]
    
    errors = []
    for col, pillar in zip(cols, pillars):
        if col == "日柱":
            continue  # 日柱天干=日主，地支验证
        exp = expected_table.get(col, {})
        if not exp:
            continue
        gan_ss = pillar["shishen"]
        zhi_ss = pillar["zhi_shishen"]
        exp_gan = exp.get("gan")
        exp_zhi = exp.get("zhi")
        if exp_gan and gan_ss != exp_gan:
            errors.append(f"{col}天干: {gan_ss}≠{exp_gan}")
        if exp_zhi and zhi_ss != exp_zhi:
            errors.append(f"{col}地支: {zhi_ss}≠{exp_zhi}")
    
    if errors:
        print(f"  {FAIL} {test_id} | 十神验证")
        for e in errors:
            print(f"     {e}")
        print(f"     日主={result['ri_zhu']}")
        for col, pillar in zip(cols, pillars):
            print(f"     {col}: {pillar['gan']}({pillar['shishen']}) {pillar['zhi']}({pillar['zhi_shishen']})")
        return False
    else:
        print(f"  {PASS} {test_id} | 十神验证")
        for col, pillar in zip(cols, pillars):
            print(f"     {col}: {pillar['gan']}({pillar['shishen']}) {pillar['zhi']}({pillar['zhi_shishen']})")
        return True


print("=" * 70)
print("  核心测试集 1：年份与节气边界")
print("=" * 70)

tc01 = calc_bazi(2024, 2, 4, 16, "男", 0)
check("TC-01", "立春前一刻(16:00<16:27)", tc01, {"年": "癸卯", "月": "乙丑", "日": "戊戌", "时": "庚申"})

tc02 = calc_bazi(2024, 2, 4, 17, "男", 0)
check("TC-02", "立春后一刻(17:00>16:27)", tc02, {"年": "甲辰", "月": "丙寅", "日": "戊戌", "时": "辛酉"})

tc03 = calc_bazi(2024, 3, 5, 9, "男", 0)
check("TC-03", "惊蛰前一刻(9:00<10:22)", tc03, {"年": "甲辰", "月": "丙寅", "日": "戊辰", "时": "丁巳"})

tc04 = calc_bazi(2024, 3, 5, 11, "男", 0)
check("TC-04", "惊蛰后一刻(11:00>10:22)", tc04, {"年": "甲辰", "月": "丁卯", "日": "戊辰", "时": "戊午"})

print()
print("=" * 70)
print("  核心测试集 2：子时陷阱与特殊历法")
print("=" * 70)

tc05 = calc_bazi(2023, 5, 15, 0, "男", 30)
check("TC-05", "早子时(00:30)", tc05, {"年": "癸卯", "月": "丁巳", "日": "癸酉", "时": "壬子"})

tc06 = calc_bazi(2023, 5, 15, 23, "男", 30)
check("TC-06", "晚/夜子时(23:30)", tc06, {"年": "癸卯", "月": "丁巳", "日": "癸酉", "时": "甲子"})

tc07 = calc_bazi(2023, 4, 1, 12, "男", 0)
check("TC-07", "农历闰月悖论(闰二月十一)", tc07, {"年": "癸卯", "月": "乙卯", "日": "己丑", "时": "庚午"})

tc08 = calc_bazi(2024, 2, 29, 12, "男", 0)
check("TC-08", "公历闰日(2月29日)", tc08, {"年": "甲辰", "月": "丙寅", "日": "癸亥", "时": "戊午"})

print()
print("=" * 70)
print("  核心测试集 3：十神生克映射验证")
print("=" * 70)

tc09 = calc_bazi(2024, 1, 1, 12, "男", 0)
check("TC-09a", "四柱正确性", tc09, {"年": "癸卯", "月": "甲子", "日": "甲子", "时": "庚午"})
check_shishen("TC-09b", tc09, {
    "年柱": {"gan": "正印", "zhi": "劫财"},
    "月柱": {"gan": "比肩", "zhi": "正印"},
    "时柱": {"gan": "七杀", "zhi": "伤官"},
})

tc10 = calc_bazi(2024, 5, 1, 12, "男", 0)
check("TC-10a", "四柱正确性", tc10, {"年": "甲辰", "月": "戊辰", "日": "乙丑", "时": "壬午"})
check_shishen("TC-10b", tc10, {
    "年柱": {"gan": "劫财", "zhi": "正财"},
    "月柱": {"gan": "正财", "zhi": "正财"},
    "时柱": {"gan": "正印", "zhi": "食神"},
})

print()
print("=" * 70)
print("  核心测试集 4：极端值与常规基准")
print("=" * 70)

tc11 = calc_bazi(1999, 12, 31, 12, "男", 0)
check("TC-11", "千年虫/历史边界(1999-12-31)", tc11, {"年": "己卯", "月": "丙子", "日": "丁巳", "时": "丙午"})

tc12 = calc_bazi(2000, 5, 15, 14, "男", 30)
check("TC-12", "常规基准(2000-05-15 14:30)", tc12, {"年": "庚辰", "月": "辛巳", "日": "癸酉", "时": "己未"})

print()
print("=" * 70)
print("  结果汇总")
print("=" * 70)
