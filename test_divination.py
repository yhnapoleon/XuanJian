"""
玄鉴 占卜引擎白盒测试
基于标准数学公式生成测试预期值，交叉验证 5 个引擎
"""
import sys, os, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from datetime import date
from divination.meihua import cast_by_number, HEXAGRAM_NAMES, _number_to_gua, _num_to_yao
from divination.bazi import calc_bazi, gan_zhi_day, TIAN_GAN, DI_ZHI, GAN_YIN
from divination.liuyao import cast_liuyao
from divination.lingqian import draw_by_number
from divination.ziwei import calc_ziwei

PASS = "✅"
FAIL = "❌"


# ══════════════════════════════════════════════════
# 1. 梅花易数 测试
# ══════════════════════════════════════════════════
print("=" * 60)
print("  梅花易数 (Meihua) 测试")
print("=" * 60)

meihua_cases = [
    # (n1, n2, n3, expected_ben_gua, expected_hu_gua, expected_bian_gua, expected_dong)
    (1, 2, 3, "天泽履", "风火家人", "乾为天", [3]),
    (8, 8, 6, "坤为地", "坤为地", "山地剥", [6]),
    (3, 6, 1, "火水未济", "水火既济", "火水未济", [1]),  # 动爻1翻初爻(下卦离☲初爻[1]→阴→[0,0,1]→艮→上离下艮=火山旅 wait no
    # Let me recompute: 3=离☲[1,0,1], 6=坎☵[0,1,0]. 本卦=上离下坎=火水未济 ✓
    # 互: 本卦 [下坎:0,1,0,上离:1,0,1] → [0,1,0,1,0,1]
    # 互下卦=lines[1,2,3]=[1,0,1]=离☲, 互上卦=lines[2,3,4]=[0,1,0]=坎☵
    # 互=上火下水=火水未济... wait no, 上坎下离=水火既济! (坎=6,离=3), (6,3)="水火既济" ✓
    # 变: 动爻1在下卦初爻, flip 坎[0→1,1,0]→[1,1,0]=兑
    # 变卦=上离下兑=火泽睽 (3,2)="火泽睽" ✓
]
meihua_cases_fixed = [
    # (n1, n2, n3, expected_ben, expected_hu, expected_bian, expected_dong)
    (1, 2, 3, "天泽履", "风火家人", "乾为天", [3]),
    (8, 8, 6, "坤为地", "坤为地", "山地剥", [6]),
    (3, 6, 1, "火水未济", "水火既济", "火泽睽", [1]),
]

errors = 0
for n1, n2, n3, exp_ben, exp_hu, exp_bian, exp_dong in meihua_cases_fixed:
    r = cast_by_number(n1, n2, n3)
    results = {
        "本卦": (r.ben_gua["name"], exp_ben),
        "互卦": (r.hu_gua["name"], exp_hu),
        "变卦": (r.bian_gua["name"] if r.bian_gua else "无", exp_bian),
        "动爻": (r.dong_yao, exp_dong),
    }
    all_ok = True
    for label, (got, want) in results.items():
        ok = got == want
        if not ok:
            all_ok = False
            errors += 1
            print(f"  {FAIL} ({n1},{n2},{n3}) {label}: 得到「{got}」期望「{want}」")
    if all_ok:
        print(f"  {PASS} ({n1},{n2},{n3}) → 本={r.ben_gua['name']} 互={r.hu_gua['name']} 变={r.bian_gua['name'] if r.bian_gua else '无'} 动={r.dong_yao}")

print()

# ══════════════════════════════════════════════════
# 2. 八字排盘 测试
# ══════════════════════════════════════════════════
print("=" * 60)
print("  八字排盘 (Bazi) 测试")
print("=" * 60)

# 标准公式: 日柱 = (days_since_1900_01_01 + 10) % 60
# 基准: 1900-01-01 = 甲戌 (60甲子序号 10)
# 年柱: (year - 4) % 60 (以立春为界, 立春前属上年)
# 月柱: 节气定月支 + 五虎遁定月干
# 时柱: 小时定时支 + 五鼠遁定时干

def expected_day_gz(y, m, d):
    """标准日柱公式验证"""
    delta = (date(y, m, d) - date(1900, 1, 1)).days
    idx = (delta + 10) % 60
    return TIAN_GAN[idx % 10], DI_ZHI[idx % 12]


bazi_cases = [
    # (y,m,d,hr, gender, exp_year, exp_month, exp_day, exp_hour)
    (1990, 5, 20, 8, "男", "庚午", "辛巳", (), ()),  # 先算再填
]

# 先验证日柱基础公式是否与标准一致
print("  日柱基础公式验证:")
for y, m, d, yg, mg, mz in [
    (1900, 1, 1, "甲戌", "丙子", "甲子"),      # 基准日
    (1900, 1, 31, "甲辰", "丁丑", "甲子"),     # 月底
    (1984, 2, 4, "戊申", "乙丑", "癸亥"),      # 立春当天(午前仍属癸亥年)
]:
    code_day = gan_zhi_day(date(y, m, d))
    exp_day = expected_day_gz(y, m, d)
    ok = code_day == exp_day
    print(f"    {'✅' if ok else '❌'}{y}-{m:02d}-{d:02d}: 代码={code_day[0]+code_day[1]} 标准={exp_day[0]+exp_day[1]}" 
          + ("" if ok else f"  ← 不匹配!"))

# 完整排盘测试
print("  完整四柱测试:")
bazi_full_cases = [
    # 跨立春边界: 1984-02-04 12:00 立春(约18:19)前 → 癸亥年 乙丑月
    (1984, 2, 4, 12, "男", "癸亥", "乙丑"),
    # 立春之后: 1984-02-05 12:00 → 甲子年 丙寅月
    (1984, 2, 5, 12, "男", "甲子", "丙寅"),
    # 冬至后: 2023-12-25 10:00 → 癸卯年 甲子月
    (2023, 12, 25, 10, "男", "癸卯", "甲子"),
    # 常规: 1990-06-15 14:00 → 庚午年 壬午月
    (1990, 6, 15, 14, "男", "庚午", "壬午"),
    # 年初小寒前一天: 2024-01-05 09:00 → 癸卯年 甲子月(小寒约1/6, 1/5仍子月)
    (2024, 1, 5, 9, "男", "癸卯", "甲子"),
]

for y, m, d, hr, gender, exp_year, exp_month in bazi_full_cases:
    result = calc_bazi(y, m, d, hr, gender)
    yg, yz = result["year_pillar"]["gan"], result["year_pillar"]["zhi"]
    mg, mz = result["month_pillar"]["gan"], result["month_pillar"]["zhi"]
    dg, dz = result["day_pillar"]["gan"], result["day_pillar"]["zhi"]
    hg, hz = result["hour_pillar"]["gan"], result["hour_pillar"]["zhi"]
    
    got_year = yg + yz
    got_month = mg + mz
    year_ok = got_year == exp_year
    month_ok = got_month == exp_month
    all_ok = year_ok and month_ok
    
    if not all_ok:
        errors += 1
    icon = PASS if all_ok else FAIL
    print(f"  {icon}{y}-{m:02d}-{d:02d} {hr:02d}:00 {gender} → "
          f"年:{got_year}(vs{exp_year}) 月:{got_month}(vs{exp_month}) 日:{dg}{dz} 时:{hg}{hz}")
    if not year_ok:
        print(f"     ⚠️ 年柱不匹配!")
    if not month_ok:
        print(f"     ⚠️ 月柱不匹配!")

print()

# ══════════════════════════════════════════════════
# 3. 六爻 测试
# ══════════════════════════════════════════════════
print("=" * 60)
print("  六爻 (Liuyao) 测试")
print("=" * 60)

# 用已知 coin_values 测试卦名
liuyao_cases = [
    # (coin_values, expected_gua_name, expected_moving_count)
    ([7, 7, 7, 7, 7, 7], "乾为天", 0),       # 全少阳=静卦乾
    ([8, 8, 8, 8, 8, 8], "坤为地", 0),       # 全少阴=静卦坤
    ([6, 7, 7, 7, 7, 7], "天风姤", 1),       # 初爻老阴→阳
    ([7, 7, 7, 7, 7, 9], "乾为天", 1),       # 上爻老阳→阴, 本卦仍是乾(变卦=泽天夬) 
    ([6, 9, 7, 8, 7, 8], None, 2),           # 1+2动→水风井
]

for coin_vals, exp_name, exp_moving in liuyao_cases:
    r = cast_liuyao("甲", "子", coin_vals)
    got_name = r.ben_gua["name"] if r.ben_gua else "?"
    got_moving = len(r.moving_lines)
    name_ok = exp_name is None or got_name == exp_name
    moving_ok = got_moving == exp_moving
    
    if not name_ok or not moving_ok:
        errors += 1
    icon = PASS if (name_ok and moving_ok) else FAIL
    print(f"  {icon} coin={coin_vals} → 本卦={got_name}{' vs '+exp_name if not name_ok else ''} 动爻={got_moving}")
    if r.ben_gua:
        # 验证纳甲基础数据
        najia = r.ben_gua
        print(f"      宫={najia.get('palace','?')} 五行={najia.get('wx','?')} 世={najia.get('shi_pos','?')} 应={najia.get('ying_pos','?')}")
        for i, ln in enumerate(najia.get('lines', [])):
            print(f"      爻{i+1}: {ln.get('dizhi','?')} {ln.get('liuqin','?')} {ln.get('liushou','?')} "
                  f"{'世' if ln.get('is_shi') else ''}{'应' if ln.get('is_ying') else ''}{'○' if ln.get('is_moving') else ''}")

print()

# ══════════════════════════════════════════════════
# 4. 紫微斗数 测试
# ══════════════════════════════════════════════════
print("=" * 60)
print("  紫微斗数 (Ziwei) 测试")
print("=" * 60)

ziwei_cases = [
    # 手工验证案例: 1990-06-15 12:00 男
    # 农历: 1990年五月廿三 (用zhdate确认)
    # 命宫推算: 从寅起正月顺数5月→辰, 从辰逆数12位→? (12时=12/2=6, 午时? 实际12:00是午时=7)
    # 12:00 → 午时, 时辰排位: 子1丑2寅3卯4辰5巳6午7未8申9酉10戌11亥12
    # 从辰逆数7位: 辰→卯→寅→丑→子→亥→戌 = 命宫在戌
    (1990, 6, 15, 12, "男", "zhongzhou"),
    # 元旦子时
    (2000, 1, 1, 0, "男", "zhongzhou"),
    # 1985立春后
    (1985, 2, 19, 8, "女", "zhongzhou"),
]

for y, m, d, hr, gender, school in ziwei_cases:
    result = calc_ziwei(y, m, d, hr, gender, school=school)
    # 验证关键结构
    checks = [
        ("ming_gong", result.get("ming_gong") is not None),
        ("palaces_count", len(result.get("palaces", [])) == 12),
        ("has_4hua", result.get("sihua") is not None),
        ("has_pillars", result.get("pillars") is not None),
    ]
    all_ok = all(ok for _, ok in checks)
    if not all_ok:
        errors += 1
    icon = PASS if all_ok else FAIL
    print(f"  {icon} {y}-{m}-{d} {hr}h {gender} {school}" 
          + ("" if all_ok else " ← 结构不完整!"))
    
    mg = result.get("ming_gong", {})
    print(f"      命宫={mg.get('tg','?')+mg.get('dz','?')} "
          f"纳音={mg.get('nayin','?')} 五行局={mg.get('ju_shu','?')}")
    print(f"      身宫={mg.get('shen_gong_dz','?')} "
          f"十二宫数量={len(result.get('palaces',[]))}")
    # 列出每宫主星
    for p in result.get("palaces", [])[:3]:  # 只打印前3宫
        stars = p.get("main_stars", [])
        aux = p.get("aux_stars", [])
        sihua = p.get("sihua", [])
        print(f"      {p['name']}({p.get('tg','?')+p.get('dz','?')}): "
              f"主={stars if stars else '(无)'} "
              f"辅={aux if aux else '(无)'}"
              + (f" 化={[(s['star'],s['type']) for s in sihua]}" if sihua else ""))

print()

# ══════════════════════════════════════════════════
# 5. 灵签 测试
# ══════════════════════════════════════════════════
print("=" * 60)
print("  灵签 (Lingqian) 测试")
print("=" * 60)

for n in [1, 8, 15, 32, 50, 64]:
    r = draw_by_number(n)
    if r:
        print(f"  {PASS} 卦{n}: {r['gua_name']} — {r['gua_ci']}")
    else:
        print(f"  {FAIL} 卦{n}: 加载失败")
        errors += 1

print()
print("=" * 60)
print(f"  总计: {errors} 个错误")
print("=" * 60)
