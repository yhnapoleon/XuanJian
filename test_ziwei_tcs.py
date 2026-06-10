"""
紫微斗数核心测试 — 8个用例 (v2 修复键名)
"""
import sys, os, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from divination.ziwei import calc_ziwei, DIZHI, TIAN_GAN
from datetime import datetime
from zhdate import ZhDate

PASS = "✅"
FAIL = "❌"

def check_ziwei(tc_id, desc, y, m, d, h, gender, mi=0, expectations=None):
    result = calc_ziwei(y, m, d, h, gender, mi, school="zhongzhou")
    mg = result["ming_gong"]
    palaces = result["palaces"]
    
    ming_full = mg["tg"] + mg["dz"]
    ju_shu = mg["ju_shu"]
    nayin = mg["nayin"]
    shen_dz = mg["shen_gong_dz"]
    
    # 大限方向
    daxian_dzs = [d2["dz"] for d2 in result["daxian"]]
    ming_dz = daxian_dzs[0]
    
    # 顺行判断: 命宫→下一宫 在DIZHI中是递增的
    dz_indices = [DIZHI.index(dz) for dz in daxian_dzs]
    is_shun = (dz_indices[1] - dz_indices[0]) % 12 == 1  # 递增=顺行
    direction = "顺行" if is_shun else "逆行"
    
    # 紫微星
    ziwei_dz = "?"
    for p in palaces:
        if "紫微" in p.get("main_stars", []):
            ziwei_dz = p["dz"]
    
    # 农历
    try:
        lunar = ZhDate.from_datetime(datetime(y, m, d, h, mi))
        lunar_str = f"农历{lunar.lunar_month:02d}月{lunar.lunar_day:02d}"
    except:
        lunar_str = "?"
    
    hour_name = ["子","丑","丑","寅","寅","卯","卯","辰","辰","巳","巳","午",
                 "午","未","未","申","申","酉","酉","戌","戌","亥","亥","子"][h]
    
    errors = []
    if expectations:
        for key, exp_val in expectations.items():
            if key == "ming_dz" and mg["dz"] != exp_val:
                errors.append(f"命宫地支: {mg['dz']}≠{exp_val}")
            if key == "ming_tg" and mg["tg"] != exp_val:
                errors.append(f"命宫天干: {mg['tg']}≠{exp_val}")
            if key == "ju_shu" and ju_shu != exp_val:
                errors.append(f"五行局: {ju_shu}≠{exp_val}")
            if key == "ziwei" and ziwei_dz != exp_val:
                errors.append(f"紫微星: {ziwei_dz}≠{exp_val}")
            if key == "dayun" and direction != exp_val:
                errors.append(f"大限走向: {direction}≠{exp_val}")
    
    icon = FAIL if errors else PASS
    print(f"  {icon} {tc_id} | {desc}")
    print(f"      {lunar_str} {hour_name}时 | 命宫={ming_full} | 纳音={nayin} | 局={ju_shu}")
    print(f"      紫微={ziwei_dz}宫 | 身宫={shen_dz} | 大限={direction}")
    
    if errors:
        for e in errors:
            print(f"      ⚠️  {e}")
    
    # 星曜摘要
    main_stars_summary = []
    for p in palaces:
        stars = p.get("main_stars", [])
        star_str = "/".join(stars) if stars else "-"
        main_stars_summary.append(f"{p['dz']}:{star_str}")
    print(f"      星曜: {' | '.join(main_stars_summary)}")
    
    return len(errors) == 0


print("=" * 70)
print("  1. 基础基准与阴阳顺逆")
print("=" * 70)

r1 = check_ziwei("TC-01", "阳男基准(1990-05-15 午)", 1990, 5, 15, 12, "男",
    expectations={"ming_dz": "亥", "ming_tg": "丁", "ju_shu": 5, "ziwei": "戌", "dayun": "顺行"})

r2 = check_ziwei("TC-02", "阴男基准(1995-08-08 午)", 1995, 8, 8, 12, "男",
    expectations={"ming_dz": "寅", "ming_tg": "戊", "ju_shu": 5, "ziwei": "午", "dayun": "逆行"})

print("\n" + "=" * 70)
print("  2. 早晚子时分界线")
print("=" * 70)

r3 = check_ziwei("TC-03", "早子时(1995-08-08 00:30 女)", 1995, 8, 8, 0, "女", 30,
    expectations={"ming_dz": "申", "ming_tg": "甲", "ju_shu": 2, "ziwei": "未"})

r4 = check_ziwei("TC-04", "晚子时(1995-08-08 23:30 女)", 1995, 8, 8, 23, "女", 30,
    expectations={"ming_dz": "申", "ming_tg": "甲", "ju_shu": 2, "ziwei": "申"})

print("\n" + "=" * 70)
print("  3. 农历闰月规则")
print("=" * 70)

r5 = check_ziwei("TC-05", "闰月月初(2020-05-25 男)", 2020, 5, 25, 12, "男")
r6 = check_ziwei("TC-06", "闰月月末(2020-06-15 男)", 2020, 6, 15, 12, "男")

print("\n" + "=" * 70)
print("  4. 极端五行局与除法边界")
print("=" * 70)

r7 = check_ziwei("TC-07", "极小日期(2001-02-23 二月初一 午 男)", 2001, 2, 23, 12, "男",
    expectations={"ming_dz": "酉", "ming_tg": "丁", "ju_shu": 6, "ziwei": "酉"})

r8 = check_ziwei("TC-08", "极大日期(2001-02-22 正月三十 午 男)", 2001, 2, 22, 12, "男",
    expectations={"ming_dz": "申", "ming_tg": "丙", "ju_shu": 6, "ziwei": "午"})

results = [r1, r2, r3, r4, r5, r6, r7, r8]
print("\n" + "=" * 70)
print(f"  通过: {sum(results)}/8")
print("=" * 70)
