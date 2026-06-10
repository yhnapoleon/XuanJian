"""紫微斗数排盘引擎

完整实现安命宫、排12宫、定五行局、安14主星、安辅星、定四化、排大限。
经典依据：《紫微斗数全书》(陈希夷)、《道藏》辑本。

输入：公历年/月/日/时/分/性别/经度
输出：完整12宫星盘
"""

from datetime import datetime
from zhdate import ZhDate
from divination.bazi import calc_bazi  # 复用八字模块获取四柱

# ════════════════════════════════════════════
#  基础常量
# ════════════════════════════════════════════

DIZHI = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"]
TIAN_GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"]
PALACE_NAMES = ["命宫", "兄弟宫", "夫妻宫", "子女宫", "财帛宫", "疾厄宫",
                "迁移宫", "交友宫", "官禄宫", "田宅宫", "福德宫", "父母宫"]

# 纳音五行：30对甲子 → 五行
NAYIN_WUXING = [
    "金","火","木","土","金","火",  # 0-5
    "水","土","金","木","水","土",  # 6-11
    "火","木","水","金","火","木",  # 12-17
    "土","金","火","水","土","金",  # 18-23
    "木","水","土","火","木","水",  # 24-29
]

# 五行局数映射
JU_SHU = {"金": 4, "木": 3, "水": 2, "火": 6, "土": 5}

# 紫微星定位表：[局数][农历日-1] → 地支索引（本盘地支序：寅0卯1…子10丑11）
# 规则：水二局丑起二日一宫、木三局辰起三日一宫、金四局亥起四日一宫、
#       土五局午起五日一宫、火六局酉起六日一宫（前J天共一宫，非逐日推进）
# 标准地支序（子=0）→ 本盘地支序（寅=0）：转换 = (std - 2 + 12) % 12
_ZIWEI_BASES = {2: 11, 3: 2, 4: 9, 5: 4, 6: 7}  # 各局初一紫微所在（本盘地支序）
ZIWEI_TABLE = {j: [(_ZIWEI_BASES[j] + d // j) % 12 for d in range(30)] for j in range(2, 7)}

# 紫微系主星相对位置 (counter-clockwise offset from 紫微)
ZIWEI_SERIES = {
    "天机": -1,
    "太阳": -3,
    "武曲": -4,
    "天同": -5,
    "廉贞": 4,  # or -8, same modulo 12
}

# 天府系主星相对位置 (clockwise offset from 天府)
TIANFU_SERIES = {
    "太阴": 1,
    "贪狼": 2,
    "巨门": 3,
    "天相": 4,
    "天梁": 5,
    "七杀": 6,
    "破军": 10,  # or -2
}

# 四化表：生年天干 → {化禄星, 化权星, 化科星, 化忌星}
# ════════════════════════════════════════════
# 四化诀（分派别）
# 中州/三合：标准四化
# 飞星（梁若瑜）：庚干「阳武同相」
# ════════════════════════════════════════════

SIHUA_TABLE = {
    "甲": {"禄": "廉贞", "权": "破军", "科": "武曲", "忌": "太阳"},
    "乙": {"禄": "天机", "权": "天梁", "科": "紫微", "忌": "太阴"},
    "丙": {"禄": "天同", "权": "天机", "科": "文昌", "忌": "廉贞"},
    "丁": {"禄": "太阴", "权": "天同", "科": "天机", "忌": "巨门"},
    "戊": {"禄": "贪狼", "权": "太阴", "科": "右弼", "忌": "天机"},
    "己": {"禄": "武曲", "权": "贪狼", "科": "天梁", "忌": "文曲"},
    "庚": {"禄": "太阳", "权": "武曲", "科": "太阴", "忌": "天同"},  # 中州/三合：阳武阴同
    "辛": {"禄": "巨门", "权": "太阳", "科": "文曲", "忌": "文昌"},
    "壬": {"禄": "天梁", "权": "紫微", "科": "左辅", "忌": "武曲"},
    "癸": {"禄": "破军", "权": "巨门", "科": "太阴", "忌": "贪狼"},
}

# 飞星派四化：庚干改用「阳武同相」
SIHUA_FEIXING = {**SIHUA_TABLE, "庚": {"禄": "太阳", "权": "武曲", "科": "天同", "忌": "天相"}}

# 禄存位置：生年天干 → 地支索引
LUCUN_POS = {
    "甲": 2, "乙": 3, "丙": 5, "丁": 6, "戊": 5,
    "己": 6, "庚": 8, "辛": 9, "壬": 11, "癸": 0,
}

# 天魁位置：生年天干 → 地支索引
TIANKUI_POS = {
    "甲": 6, "乙": 8, "丙": 11, "丁": 9, "戊": 0,
    "己": 0, "庚": 1, "辛": 3, "壬": 3, "癸": 5,
}

# 天钺位置：生年天干 → 地支索引
TIANYUE_POS = {
    "甲": 8, "乙": 6, "丙": 2, "丁": 0, "戊": 2,
    "己": 6, "庚": 2, "辛": 6, "壬": 5, "癸": 3,
}

# 天马位置：生年地支 → 天马地支索引
TIANMA_POS = {
    "寅": 8, "午": 8, "戌": 8,  # 寅午戌马在申
    "申": 2, "子": 2, "辰": 2,  # 申子辰马在寅
    "巳": 11, "酉": 11, "丑": 11,  # 巳酉丑马在亥
    "亥": 5, "卯": 5, "未": 5,  # 亥卯未马在巳
}

# 火星起法：(生年支, 生时支) → 火星地支索引
# 规则：寅午戌年丑卯时起，申子辰年寅戌时起，巳酉丑年卯戌时起，亥卯未年酉戌时起
_火铃基 = {
    "寅": 1, "午": 1, "戌": 1,  # 寅午戌年丑时(1)起
    "申": 2, "子": 2, "辰": 2,  # 申子辰年寅时(2)起
    "巳": 3, "酉": 3, "丑": 3,  # 巳酉丑年卯时(3)起
    "亥": 9, "卯": 9, "未": 9,  # 亥卯未年酉时(9)起
}

# 铃星起法与火星同基但不同起始时
# 寅午戌年卯时起，申子辰年戌时起，巳酉丑年戌时起，亥卯未年戌时起
_铃基 = {
    "寅": 3, "午": 3, "戌": 3,  # 寅午戌年卯时(3)起
    "申": 10, "子": 10, "辰": 10,  # 申子辰年戌时(10)起
    "巳": 10, "酉": 10, "丑": 10,  # 巳酉丑年戌时(10)起
    "亥": 10, "卯": 10, "未": 10,  # 亥卯未年戌时(10)起
}


# ════════════════════════════════════════════
#  辅助函数
# ════════════════════════════════════════════

def _hz_idx(hz: str) -> int:
    """将时辰地支转为索引（子=0）"""
    mapping = {"子": 0, "丑": 1, "寅": 2, "卯": 3, "辰": 4, "巳": 5,
               "午": 6, "未": 7, "申": 8, "酉": 9, "戌": 10, "亥": 11}
    return mapping[hz]


def _dl_idx(dz: str) -> int:
    """将斗数地支转为索引（寅=0）"""
    return DIZHI.index(dz)


def _dl_dz(idx: int) -> str:
    """斗数地支索引 → 地支名"""
    return DIZHI[idx % 12]


def _get_nayin(gan: str, zhi: str) -> str:
    """获取干支组合的纳音五行"""
    g = TIAN_GAN.index(gan)
    z = DIZHI.index(zhi)  # 注意：这里用标准地支序（寅=0），需要转为子=0

    # Computes the 60-jiazi index
    # Standard: stem and branch both advance by 1 each step
    # j ≡ g (mod 10), j ≡ z_normal (mod 12), where z_normal uses 子=0
    Z_NORMAL = {"子": 0, "丑": 1, "寅": 2, "卯": 3, "辰": 4, "巳": 5,
                "午": 6, "未": 7, "申": 8, "酉": 9, "戌": 10, "亥": 11}
    z_normal = Z_NORMAL[zhi]

    # Find j: j ≡ g (mod 10), j ≡ z_normal (mod 12)
    for t in range(6):
        j = g + 10 * t
        if j % 12 == z_normal:
            pair = j // 2
            return NAYIN_WUXING[pair]
    return "土"  # fallback


def _get_ju_shu(nayin: str) -> int:
    """纳音五行 → 局数"""
    return JU_SHU.get(nayin, 5)


# ════════════════════════════════════════════
#  核心排盘算法
# ════════════════════════════════════════════

def calc_ziwei(year: int, month: int, day: int, hour: int,
               gender: str = "男", minute: int = 0, lon: float = 120.0,
               school: str = "zhongzhou") -> dict:
    """
    紫微斗数完整排盘

    Args:
        year: 公历年
        month: 公历月
        day: 公历日
        hour: 公历时 (0-23)
        gender: "男" 或 "女"
        minute: 分
        lon: 经度（默认120°）
        school: 派别 "zhongzhou"(中州,默认) | "sanhe"(三合) | "feixing"(飞星)

    Returns:
        完整星盘 dict
    """
    # 1. 复用八字模块获取四柱
    bazi = calc_bazi(year, month, day, hour, gender, minute, lon)

    year_gan = bazi["year_pillar"]["gan"]    # 年干
    year_zhi = bazi["year_pillar"]["zhi"]    # 年支

    # 农历转换（紫微斗数按农历月日排盘）
    try:
        lunar = ZhDate.from_datetime(datetime(year, month, day, hour, minute))
        lunar_m = lunar.lunar_month
        lunar_d = lunar.lunar_day
    except Exception:
        lunar_m = month
        lunar_d = day

    # 生时地支
    hour_zhi = bazi.get("hour_zhi_ziwei", None)
    if hour_zhi is None:
        shichen = ["子", "丑", "丑", "寅", "寅", "卯", "卯", "辰", "辰",
                   "巳", "巳", "午", "午", "未", "未", "申", "申", "酉",
                   "酉", "戌", "戌", "亥", "亥", "子"]
        hour_zhi = shichen[hour]

    # 2. 安命宫：以寅宫起正月，顺数至生月，再起子时逆数至生时（顺月逆时法，现代主流）
    ming_gong_idx = (lunar_m - 1 - _hz_idx(hour_zhi) + 12) % 12
    
    # 2b. 安身宫：以寅宫起正月，顺数至生月，再起子时顺数至生时（参考 iztro 顺月顺时法）
    shen_gong_idx = (lunar_m - 1 + _hz_idx(hour_zhi)) % 12

    # 3. 排12宫
    palaces = []
    for i in range(12):
        pal_idx = (ming_gong_idx - i + 12) % 12
        palaces.append({
            "name": PALACE_NAMES[i],
            "dz": DIZHI[pal_idx],
            "dz_idx": pal_idx,
            "order": i,
        })

    # 4. 定五行局：命宫纳音 → 局数
    #    需先定命宫天干（用五虎遁）
    ming_gong_dz = palaces[0]["dz"]
    ming_gong_tg = _wuhudun(year_gan, _dl_idx(ming_gong_dz))
    nayin = _get_nayin(ming_gong_tg, ming_gong_dz)
    ju_shu = _get_ju_shu(nayin)

    palaces[0]["tg"] = ming_gong_tg
    palaces[0]["nayin"] = nayin

    # 其余11宫天干：顺排
    tg_start = TIAN_GAN.index(ming_gong_tg)
    for i in range(1, 12):
        palaces[i]["tg"] = TIAN_GAN[(tg_start + i) % 10]

    # 5. 安14主星
    main_stars = {}

    # 5a. 安紫微星（局数除日数法，参考 iztro）
    # 口诀：六五四三二，酉午亥辰丑。局数除日数，商数宫前走。
    #       若见数无余，便要起虎口。日数小於局，还直宫中守。
    _day = lunar_d
    if hour_zhi == '子' and hour >= 23:  # 晚子时加一天
        _day = min(_day + 1, 30)
    
    offset = -1
    quotient = 0
    remainder_val = -1
    five_val = ju_shu  # 五行局数值：2,3,4,5,6
    
    while remainder_val != 0:
        offset += 1
        divisor = _day + offset
        quotient = divisor // five_val
        remainder_val = divisor % five_val
    
    quotient %= 12
    ziwei_pos = quotient - 1  # 以寅为0，商减1
    
    if offset % 2 == 0:
        ziwei_pos += offset  # 偶数次循环：顺行
    else:
        ziwei_pos -= offset  # 奇数次循环：逆行
    
    ziwei_pos %= 12
    main_stars["紫微"] = ziwei_pos

    # 5b. 紫微系
    for star, offset_val in ZIWEI_SERIES.items():
        main_stars[star] = (ziwei_pos + offset_val + 12) % 12

    # 5c. 安天府（镜像法：天府 = 12 - 紫微，参考 iztro）
    tianfu_pos = (12 - ziwei_pos) % 12
    main_stars["天府"] = tianfu_pos

    # 5d. 天府系
    for star, offset in TIANFU_SERIES.items():
        main_stars[star] = (tianfu_pos + offset) % 12

    # 6. 安辅星（参考 iztro 定位规则）
    aux_stars = {}
    h_idx = _hz_idx(hour_zhi)

    # 地支常量（本盘坐标系：寅=0,卯=1,...,子=10,丑=11）
    _CHEN = 2   # 辰
    _XU = 8     # 戌
    _HAI = 9    # 亥
    _YIN = 0    # 寅
    _MAO = 1    # 卯
    _SI = 3     # 巳
    _WU = 4     # 午
    _SHEN = 6   # 申
    _YOU = 7    # 酉
    _ZI = 10    # 子
    _CHOU = 11  # 丑
    _WEI = 5    # 未

    # 文昌/文曲（生时）
    aux_stars["文昌"] = (_XU - h_idx + 12) % 12     # 戌起逆行
    aux_stars["文曲"] = (_CHEN + h_idx) % 12          # 辰起顺行

    # 左辅/右弼（生月）
    aux_stars["左辅"] = (_CHEN + (lunar_m - 1)) % 12    # 辰起顺行
    aux_stars["右弼"] = (_XU - (lunar_m - 1) + 12) % 12  # 戌起逆行

    # 天魁/天钺（生年干，参考 iztro）
    # 甲戊庚丑未、乙己子申、辛午寅、壬癸卯巳、丙丁亥酉
    if year_gan in TIANKUI_POS:
        aux_stars["天魁"] = TIANKUI_POS[year_gan]
        aux_stars["天钺"] = TIANYUE_POS[year_gan]

    # 禄存（生年干，标准地支序 → 本盘地支序）
    # iztro: 甲寅 乙卯 丙戊巳 丁己午 庚申 辛酉 壬亥 癸子
    _LU_STD = {'甲':2,'乙':3,'丙':5,'丁':6,'戊':5,'己':6,'庚':8,'辛':9,'壬':11,'癸':0}  # 标准地支序(子=0)
    if year_gan in _LU_STD:
        aux_stars["禄存"] = (_LU_STD[year_gan] - 2 + 12) % 12  # 转换为本盘地支序(寅=0)
        lucun = aux_stars["禄存"]
        aux_stars["擎羊"] = (lucun + 1) % 12   # 禄存前一宫
        aux_stars["陀罗"] = (lucun - 1 + 12) % 12  # 禄存后一宫

    # 天马（生年支，参考 iztro）
    # 寅午戌→申(6), 申子辰→寅(0), 巳酉丑→亥(9), 亥卯未→巳(3)
    _TM = {'寅':_SHEN,'午':_SHEN,'戌':_SHEN,
           '申':_YIN,'子':_YIN,'辰':_YIN,
           '巳':_HAI,'酉':_HAI,'丑':_HAI,
           '亥':_SI,'卯':_SI,'未':_SI}
    if year_zhi in _TM:
        aux_stars["天马"] = _TM[year_zhi]

    # 火星/铃星（生年支+生时，参考 iztro）
    # 申子辰：火寅(0)铃戌(8)；寅午戌：火丑(11)铃卯(1)；
    # 巳酉丑：火卯(1)铃戌(8)；亥卯未：火酉(7)铃戌(8)
    _HL = {'申':(_YIN,_XU),'子':(_YIN,_XU),'辰':(_YIN,_XU),
           '寅':(_CHOU,_MAO),'午':(_CHOU,_MAO),'戌':(_CHOU,_MAO),
           '巳':(_MAO,_XU),'酉':(_MAO,_XU),'丑':(_MAO,_XU),
           '亥':(_YOU,_XU),'卯':(_YOU,_XU),'未':(_YOU,_XU)}
    if year_zhi in _HL:
        fire_base, ling_base = _HL[year_zhi]
        aux_stars["火星"] = (fire_base + h_idx) % 12
        aux_stars["铃星"] = (ling_base + h_idx) % 12

    # 地空/地劫（生时，参考 iztro）
    aux_stars["地空"] = (_HAI - h_idx + 12) % 12   # 亥起逆行
    aux_stars["地劫"] = (_HAI + h_idx) % 12         # 亥起顺行

    # 7. 汇总每宫星曜
    for pal in palaces:
        p_idx = pal["dz_idx"]
        pal["main_stars"] = [s for s, pos in main_stars.items() if pos == p_idx]
        pal["aux_stars"] = [s for s, pos in aux_stars.items() if pos == p_idx]

    # 8. 定四化（按派别选择四化表）
    if school == "feixing":
        sihua_table = SIHUA_FEIXING
    else:
        sihua_table = SIHUA_TABLE  # 中州/三合用同一套
    
    sihua_mapping = sihua_table.get(year_gan, {})
    sihua = {}
    for hua_type, star in sihua_mapping.items():
        pos = main_stars.get(star) or aux_stars.get(star)
        sihua[star] = {
            "type": hua_type,
            "star": star,
            "position": pos,
        }

    # 标记各宫星曜的四化
    for pal in palaces:
        pal["sihua"] = []
        for star in pal["main_stars"] + pal["aux_stars"]:
            if star in sihua:
                pal["sihua"].append({"star": star, "type": sihua[star]["type"]})

    # 9. 排大限
    # 阳男阴女顺行，阴男阳女逆行
    yang_nian = TIAN_GAN.index(year_gan) % 2 == 0  # 甲丙戊庚壬为阳
    shun_xing = (yang_nian and gender == "男") or (not yang_nian and gender == "女")

    daxian = []
    qiyun_age = ju_shu  # 起始岁数 = 局数
    # 宫殿顺序为逆时针 (ming_gong_idx 递减)
    # 顺行=dizhi递增=pal_idx递减, 逆行=dizhi递减=pal_idx递增
    for i in range(12):
        if shun_xing:
            pal_idx = (12 - i) % 12  # 顺行: dz递增 (亥→子→丑→...)
        else:
            pal_idx = i               # 逆行: dz递减 (亥→戌→酉→...)

        daxian.append({
            "palace": PALACE_NAMES[pal_idx],
            "start_age": qiyun_age + i * 10,
            "end_age": qiyun_age + (i + 1) * 10 - 1,
            "dz": palaces[pal_idx]["dz"],
        })

    # 10. 构建返回结果
    # 10. 文华分析 + 格局判定
    wenhua = _calculate_wenhua(palaces, sihua, ming_gong_idx)
    patterns = check_patterns(palaces)

    return {
        "method": "ziwei",
        "birth": {
            "year": year, "month": month, "day": day,
            "hour": hour, "gender": gender,
            "year_gan": year_gan, "year_zhi": year_zhi,
            "lunar_month": lunar_m, "lunar_day": lunar_d,
            "hour_zhi": hour_zhi,
        },
        "ming_gong": {
            "tg": ming_gong_tg,
            "dz": ming_gong_dz,
            "nayin": nayin,
            "ju_shu": ju_shu,
            "shen_gong_dz": DIZHI[shen_gong_idx],  # 身宫（顺月顺时法，参考 iztro）
        },
        "palaces": palaces,
        "sihua": sihua,
        "daxian": daxian,
        "bazi_pillars": {
            "year": bazi.get("year_pillar", ""),
            "month": bazi.get("month_pillar", ""),
            "day": bazi.get("day_pillar", ""),
            "hour": bazi.get("hour_pillar", ""),
        },
        "wenhua": wenhua,
        "patterns": patterns,
        "summary": _build_summary(palaces, sihua, daxian, ming_gong_tg, ming_gong_dz),
        "school": school,
    }


def _wuhudun(year_gan: str, dz_idx: int) -> str:
    """五虎遁：年干 + 地支寅位 → 该地支的天干"""
    # 甲己之年丙作首，乙庚之年戊为头...
    gan_map = {"甲": 2, "己": 2, "乙": 4, "庚": 4, "丙": 6, "辛": 6,
               "丁": 8, "壬": 8, "戊": 0, "癸": 0}
    base = gan_map.get(year_gan, 2)
    return TIAN_GAN[(base + dz_idx) % 10]


def _build_summary(palaces: list, sihua: dict, daxian: list,
                   ming_tg: str, ming_dz: str) -> str:
    """生成命盘概要"""
    ming = palaces[0]
    main = ming["main_stars"]

    parts = [f"命宫「{ming_tg}{ming_dz}」"]
    if main:
        parts.append(f"主星：{'、'.join(main)}")
    if ming["aux_stars"]:
        parts.append(f"辅星：{'、'.join(ming['aux_stars'])}")

    if sihua:
        hua_parts = []
        for star, info in sihua.items():
            hua_parts.append(f"{star}化{info['type']}")
        parts.append(f"四化：{'，'.join(hua_parts)}")

    age = daxian[0]["start_age"]
    parts.append(f"起运：{age}岁")

    return "。".join(parts) + "。"


# ════════════════════════════════════════════
#  格局判定
# ════════════════════════════════════════════

# ── 日/月 庙旺落陷（按地支，本盘坐标系 寅=0）──
# 太阳：寅卯辰巳午→庙旺, 未申→平, 酉戌亥子丑→落陷
_SUN_STRONG = {0, 1, 2, 3, 4}   # 寅卯辰巳午
_SUN_WEAK  = {7, 8, 9, 10, 11}  # 酉戌亥子丑
# 太阴：酉戌亥子丑→庙旺, 寅卯→平, 辰巳午未申→落陷
_MOON_STRONG = {7, 8, 9, 10, 11}  # 酉戌亥子丑
_MOON_WEAK   = {2, 3, 4, 5, 6}    # 辰巳午未申


def _calculate_wenhua(palaces: list, sihua: dict, ming_idx: int) -> dict:
    """
    文华指数综合计算。
    公式：(基础 + 文星核心) × 品质 + combo + bonus → 0-99
    """
    trends: list[dict] = []  # {text, dir} dir: "up" | "down" | "combo" | "pattern"

    # ── 便捷映射 ──
    palace_by_idx = {p["dz_idx"]: p for p in palaces}

    def _all_stars(idx: int) -> set:
        p = palace_by_idx.get(idx, {})
        return set(p.get("main_stars", []) + p.get("aux_stars", []))

    _CAI = (ming_idx + 4) % 12
    _GUAN = (ming_idx + 8) % 12
    _QIAN = (ming_idx + 6) % 12
    _wenshi_gong = [ming_idx, _CAI, _GUAN, _QIAN]

    # ════════════════════════════════════════
    # STEP 1：文星核心分 + Combo
    # ════════════════════════════════════════
    base = 15
    _CORE_W = {
        "文昌": {ming_idx: 38, _GUAN: 30, _QIAN: 25, _CAI: 20},
        "文曲": {ming_idx: 33, _GUAN: 26, _QIAN: 22, _CAI: 17},
        "天魁": {ming_idx: 14, _GUAN: 10, _QIAN: 8,  _CAI: 6},
        "天钺": {ming_idx: 14, _GUAN: 10, _QIAN: 8,  _CAI: 6},
    }
    wen_found: dict[str, tuple[int, str]] = {}  # star → (score, gong_name)
    for star in ["文昌", "文曲", "天魁", "天钺"]:
        best = 0; best_gong_name = ""
        for gong_idx, w in _CORE_W.get(star, {}).items():
            if star in _all_stars(gong_idx) and w > best:
                best = w; best_gong_name = palace_by_idx.get(gong_idx, {}).get("name", "?")
        if best > 0:
            wen_found[star] = (best, best_gong_name)
            # 趋势：按权重大小决定 + 数量
            if best >= 33:    plus = "+++"
            elif best >= 20:  plus = "++"
            else:             plus = "+"
            trends.append({"text": f"{star}在{best_gong_name} {plus}", "dir": "up"})

    wen_core = min(sum(v[0] for v in wen_found.values()), 75)

    # Combo：多文星同现额外加成
    combo_score = 0
    wen_names = set(wen_found.keys())
    _wen_star_positions = {}  # star → dz_idx
    for star in ["文昌", "文曲", "天魁", "天钺"]:
        for idx in _wenshi_gong:
            if star in _all_stars(idx):
                _wen_star_positions[star] = idx

    # 昌曲俱在文宫（不限同宫）
    if {"文昌", "文曲"}.issubset(wen_names):
        chang_pos = _wen_star_positions.get("文昌")
        qu_pos = _wen_star_positions.get("文曲")
        if chang_pos is not None and qu_pos is not None and chang_pos == qu_pos:
            combo_score += 15
            trends.append({"text": f"昌曲同宫 {palace_by_idx.get(chang_pos,{}).get('name','?')}，文华大盛", "dir": "combo"})
        else:
            combo_score += 10
            trends.append({"text": "昌曲双星照文宫，才名远播", "dir": "combo"})

    # 魁钺俱在文宫
    if {"天魁", "天钺"}.issubset(wen_names):
        combo_score += 8
        trends.append({"text": "魁钺双临文宫，贵人提携", "dir": "combo"})

    # 昌+魁 or 曲+钺 经典搭配
    if "文昌" in wen_names and "天魁" in wen_names:
        combo_score += 6
        trends.append({"text": "文昌天魁并见，科甲有助", "dir": "combo"})
    if "文曲" in wen_names and "天钺" in wen_names:
        combo_score += 6
        trends.append({"text": "文曲天钺并见，才名得显", "dir": "combo"})

    combo_score = min(combo_score, 35)

    # ════════════════════════════════════════
    # STEP 2：品质系数（0.85-1.25）
    # ════════════════════════════════════════
    quality = 1.0

    # 四化
    sihua_star_types = set()
    for star_name, info in sihua.items():
        htype = info["type"]
        hpos = info.get("position")
        sihua_star_types.add((star_name, htype))

        if htype == "科" and star_name in ("文昌", "文曲"):
            quality += 0.12
            trends.append({"text": f"{star_name}化科 \u2b06", "dir": "up"})
        elif htype == "忌" and star_name in ("文昌", "文曲"):
            quality -= 0.08
            trends.append({"text": f"{star_name}化忌 \u2b07", "dir": "down"})
        elif htype == "科" and hpos in _wenshi_gong:
            quality += 0.06
        elif htype == "禄" and star_name == "太阳":
            quality += 0.05
            trends.append({"text": "太阳化禄 \u2b06", "dir": "up"})

    # 日月
    sun_pos = moon_pos = None
    for idx in range(12):
        stars = _all_stars(idx)
        if "太阳" in stars: sun_pos = idx
        if "太阴" in stars: moon_pos = idx

    if sun_pos is not None:
        if sun_pos in _SUN_STRONG:
            quality += 0.05; trends.append({"text": "日丽中天 \u2b06", "dir": "up"})
        elif sun_pos in _SUN_WEAK:
            quality -= 0.05; trends.append({"text": "日沉西海 \u2b07", "dir": "down"})
    if moon_pos is not None:
        if moon_pos in _MOON_STRONG:
            quality += 0.05; trends.append({"text": "月朗天门 \u2b06", "dir": "up"})
        elif moon_pos in _MOON_WEAK:
            quality -= 0.05; trends.append({"text": "月晦星稀 \u2b07", "dir": "down"})
    if sun_pos in _wenshi_gong and moon_pos in _wenshi_gong:
        quality += 0.06; trends.append({"text": "日月并照文宫 \u2b06", "dir": "up"})

    # 煞星
    sha_stars = {"擎羊", "陀罗", "火星", "铃星"}
    for gong_idx in _wenshi_gong:
        gong_wen = {"文昌", "文曲"} & _all_stars(gong_idx)
        if gong_wen:
            opp_idx = (gong_idx + 6) % 12
            opp_sha = _all_stars(opp_idx) & sha_stars
            for _ in opp_sha:
                quality -= 0.03
            if opp_sha:
                gong_name = palace_by_idx.get(gong_idx, {}).get("name", "?")
                trends.append({"text": f"煞星冲{gong_name}文星 \u2b07", "dir": "down"})
    if _all_stars(ming_idx) & {"地空", "地劫"}:
        quality -= 0.05; trends.append({"text": "空劫守命 \u2b07", "dir": "down"})

    quality = round(max(0.85, min(1.25, quality)), 2)

    # ════════════════════════════════════════
    # STEP 3：额外加分（智慧辅星 + 格局）
    # ════════════════════════════════════════
    bonus = 0

    if "天梁" in _all_stars(ming_idx):
        bonus += 8; trends.append({"text": "天梁坐命，清贵学术", "dir": "up"})
    elif "天梁" in _all_stars(_GUAN):
        bonus += 5; trends.append({"text": "天梁在官禄", "dir": "up"})
    if "天同" in _all_stars(ming_idx):
        bonus += 6; trends.append({"text": "天同坐命，文艺天赋", "dir": "up"})
    elif "天同" in _all_stars(_QIAN):
        bonus += 4; trends.append({"text": "天同在迁移", "dir": "up"})
    if "天机" in _all_stars(ming_idx):
        bonus += 6; trends.append({"text": "天机坐命，机变无双", "dir": "up"})

    # 格局
    sanfang_set = set()
    for idx in [ming_idx, _CAI, _GUAN]:
        sanfang_set |= _all_stars(idx)

    if {"太阳", "天梁", "文昌", "禄存"}.issubset(sanfang_set):
        bonus += 15; trends.append({"text": "🔥 阳梁昌禄格", "dir": "pattern"})
    elif {"太阳", "天梁", "文昌"}.issubset(sanfang_set):
        bonus += 8; trends.append({"text": "阳梁昌会", "dir": "pattern"})

    wen_in_sanfang = {"文昌", "文曲", "天魁", "天钺"} & sanfang_set
    if len(wen_in_sanfang) >= 3:
        bonus += 12; trends.append({"text": "🔥 文星拱命格", "dir": "pattern"})

    ke_stars = {sn for sn, ht in sihua_star_types if ht == "科"}
    if ke_stars & (_all_stars(11) | _all_stars(1) | _all_stars(_QIAN)):
        bonus += 8; trends.append({"text": "科星夹照命宫", "dir": "pattern"})

    bonus = min(bonus, 30)

    # ════════════════════════════════════════
    # 最终计算（带衰减曲线，raw 可超 100，显示映射到 0-99）
    # ════════════════════════════════════════
    raw = (base + wen_core + combo_score) * quality + bonus

    # 衰减映射：70 以下线性，70-110 减速，110+ 极慢趋近 99
    if raw <= 70:
        final = round(raw)
    elif raw <= 110:
        final = round(70 + (raw - 70) * 0.55)
    else:
        final = min(99, round(92 + (raw - 110) * 0.35))

    if final >= 85:
        level = "文星耀命"
        level_desc = "天赋异禀，科举功名如探囊取物，宜走学术文途，可望大成。"
    elif final >= 65:
        level = "文华出众"
        level_desc = "学习能力优异，考试运佳，深造必有成就。"
    elif final >= 45:
        level = "文华中上"
        level_desc = "有一定天赋，后天努力可以补足，宜选对方向深耕。"
    elif final >= 25:
        level = "文星平平"
        level_desc = "非科甲之命，但勤能补拙，脚踏实地亦有成就。"
    else:
        level = "文星黯淡"
        level_desc = "命盘文星不显，不宜走纯学术路线，可考虑技艺、经商等其他途径。"

    return {
        "score": final,
        "level": level,
        "level_desc": level_desc,
        "breakdown": {
            "基础灵性": base,
            "文星核心": wen_core,
            "combo加分": combo_score,
            "品质系数": quality,
            "原始分": round(raw),
            "额外加分": bonus,
        },
        "core": wen_core,
        "base": base,
        "combo": combo_score,
        "quality": quality,
        "raw": round(raw),
        "bonus": bonus,
        "trends": trends,
    }

def check_patterns(palaces: list) -> list:
    """检查常见格局"""
    patterns = []
    all_main = set()
    for p in palaces:
        for s in p["main_stars"]:
            all_main.add(s)

    # 杀破狼：七杀+破军+贪狼任一
    if {"七杀", "破军", "贪狼"} & all_main:
        patterns.append("杀破狼：变动激烈，宜创业、军警、外务")

    # 机月同梁：天机+太阴+天同+天梁
    if {"天机", "太阴", "天同", "天梁"} <= all_main:
        patterns.append("机月同梁：心慈性善，宜公职、文职、公益")

    # 紫府同宫
    ming = palaces[0]
    if "紫微" in ming["main_stars"] and "天府" in ming["main_stars"]:
        patterns.append("紫府同宫：最高格局之一，出将入相，富贵双全")

    # 日月并明：太阳+太阴在命/迁移
    if "太阳" in ming["main_stars"] and "太阴" in ming["main_stars"]:
        patterns.append("日月并明：光明磊落，为人公正，有领袖气质")

    # 文星拱命：文昌+文曲+天魁+天钺会于命宫三方
    wenxing = {"文昌", "文曲", "天魁", "天钺"}
    ming_set = set(ming["main_stars"] + ming["aux_stars"])
    if len(wenxing & ming_set) >= 3:
        patterns.append("文星拱命：文华出众，科举功名顺遂，宜学术文艺")

    return patterns
