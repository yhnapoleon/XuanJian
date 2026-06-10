"""八字排盘引擎
计算四柱（年/月/日/时）、十神、五行旺衰
"""
from datetime import date, datetime
from dataclasses import dataclass, field

# ── 天干地支基础 ──
TIAN_GAN = "甲乙丙丁戊己庚辛壬癸"
DI_ZHI = "子丑寅卯辰巳午未申酉戌亥"
WU_XING = {
    "甲": "木", "乙": "木", "丙": "火", "丁": "火",
    "戊": "土", "己": "土", "庚": "金", "辛": "金",
    "壬": "水", "癸": "水",
    "子": "水", "丑": "土", "寅": "木", "卯": "木",
    "辰": "土", "巳": "火", "午": "火", "未": "土",
    "申": "金", "酉": "金", "戌": "土", "亥": "水",
}
GAN_YIN = {g: (i % 2 == 0) for i, g in enumerate(TIAN_GAN)}  # 甲丙戊庚壬=阳
# 地支本气藏干阴阳（用于十神计算）
# 子=癸(阴) 丑=己(阴) 寅=甲(阳) 卯=乙(阴) 辰=戊(阳) 巳=丙(阳)
# 午=丁(阴) 未=己(阴) 申=庚(阳) 酉=辛(阴) 戌=戊(阳) 亥=壬(阳)
DZ_YIN = {d: y for d, y in zip(DI_ZHI, [False, False, True, False, True, True, False, False, True, False, True, True])}

# 生肖
SHENGXIAO = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"]

# ── 月柱节令（节，固定日期近似） ──
# 月地支：正月寅, ..., 十二月丑
JIE_QI = [
    (1, 4, 5),   # 立春 ~2.4 → 寅月
    (2, 4, 6),   # 惊蛰 ~3.6 → 卯月
    (3, 4, 5),   # 清明 ~4.5 → 辰月
    (4, 5, 6),   # 立夏 ~5.6 → 巳月
    (5, 5, 6),   # 芒种 ~6.6 → 午月
    (6, 6, 7),   # 小暑 ~7.7 → 未月
    (7, 7, 8),   # 立秋 ~8.8 → 申月
    (8, 7, 8),   # 白露 ~9.8 → 酉月
    (9, 8, 9),   # 寒露 ~10.9 → 戌月
    (10, 7, 8),  # 立冬 ~11.8 → 亥月
    (11, 7, 8),  # 大雪 ~12.8 → 子月
    (12, 5, 7),  # 小寒 ~1.6  → 丑月
]

# ── 天干与地支的五行生克关系 ──
# 生我(印): 水→木, 木→火, 火→土, 土→金, 金→水
# 我生(食伤): 木→火, 火→土, 土→金, 金→水, 水→木
# 克我(官杀): 金→木, 水→火, 木→土, 火→金, 土→水
# 我克(财): 木→土, 土→水, 水→火, 火→金, 金→木

SHENG_WO = {"木": "水", "火": "木", "土": "火", "金": "土", "水": "金"}
WO_SHENG = {"木": "火", "火": "土", "土": "金", "金": "水", "水": "木"}
KE_WO = {"木": "金", "火": "水", "土": "木", "金": "火", "水": "土"}
WO_KE = {"木": "土", "火": "金", "土": "水", "金": "木", "水": "火"}


def days_since_1900(d: date) -> int:
    """距离 1900-01-01 的天数"""
    return (d - date(1900, 1, 1)).days


def gan_zhi_day(d: date) -> tuple[str, str]:
    """计算日柱干支（基准: 1900-01-01=甲戌日，60甲子序号 10）"""
    t = (days_since_1900(d) + 10) % 60  # 10 = 甲戌 在60甲子中的序号(0-indexed)
    return TIAN_GAN[t % 10], DI_ZHI[t % 12]


def _find_month_gz(month: int, day: int, year_gan: str,
                    hour: int = 0, year: int = None) -> tuple[str, str]:
    """根据公历月日时 + 年干 + 年份 → 月柱干支

    节气与月支对应（从立春起寅月）：
      立春→寅月 惊蛰→卯月 清明→辰月 立夏→巳月
      芒种→午月 小暑→未月 立秋→申月 白露→酉月
      寒露→戌月 立冬→亥月 大雪→子月 小寒→丑月
    """
    # 节气 → 月支索引 & 名称
    JIEQI_ORDER = [
        ("小寒", 1),  ("立春", 2),  ("惊蛰", 3),
        ("清明", 4),  ("立夏", 5),  ("芒种", 6),
        ("小暑", 7),  ("立秋", 8),  ("白露", 9),
        ("寒露", 10), ("立冬", 11), ("大雪", 0),
    ]

    # 确定使用年份 (大雪～小寒之间，节气表的年份可能+1)
    if year is None:
        year = 2024  # default fallback
    # 1月1日～小寒前：用前一年的节气表（正值大雪-小寒间）
    jq_year = year if not (month == 1 and day < 6) else year - 1

    # 找到当前时刻已过的最新节气
    zhi_idx = 0  # 默认子月
    for jq_name, zi in JIEQI_ORDER:
        jm, jd, jh = _get_jieqi(jq_year, jq_name)
        if (month > jm or (month == jm and day > jd) or
            (month == jm and day == jd and hour >= jh)):
            zhi_idx = zi

    zhi = DI_ZHI[zhi_idx]

    # 月干：年干 → 月干  ("甲己之年丙作首")
    yg_idx = TIAN_GAN.index(year_gan)
    # 甲己→丙(2), 乙庚→戊(4), 丙辛→庚(6), 丁壬→壬(8), 戊癸→甲(0)
    gan_start = [2, 4, 6, 8, 0, 2, 4, 6, 8, 0][yg_idx]
    gan = TIAN_GAN[(gan_start + (zhi_idx - 2) % 12) % 10]  # 寅月起算
    return gan, zhi


def _find_hour_gz(hour: int, day_gan: str) -> tuple[str, str]:
    """根据小时 + 日干 → 时柱干支
    
    时辰与地支对应：
      23:00-01:00 → 子(0)   01:00-03:00 → 丑(1)
      03:00-05:00 → 寅(2)   05:00-07:00 → 卯(3)
      07:00-09:00 → 辰(4)   09:00-11:00 → 巳(5)
      11:00-13:00 → 午(6)   13:00-15:00 → 未(7)
      15:00-17:00 → 申(8)   17:00-19:00 → 酉(9)
      19:00-21:00 → 戌(10)  21:00-23:00 → 亥(11)
    """
    # 小时 → 时辰地支索引（每两小时一个时辰，23点为子时）
    # 0→子, 1-2→丑, 3-4→寅, 5-6→卯, 7-8→辰, 9-10→巳,
    # 11-12→午, 13-14→未, 15-16→申, 17-18→酉, 19-20→戌, 21-22→亥, 23→子
    h_map = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6,
             6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 0]
    zhi_idx = h_map[hour % 24]
    zhi = DI_ZHI[zhi_idx]

    # 时干：日干 → 时干 ("甲己还加甲")
    dg_idx = TIAN_GAN.index(day_gan)
    # 甲己→甲(0), 乙庚→丙(2), 丙辛→戊(4), 丁壬→庚(6), 戊癸→壬(8)
    gan_start = [0, 2, 4, 6, 8, 0, 2, 4, 6, 8][dg_idx]
    gan = TIAN_GAN[(gan_start + zhi_idx) % 10]
    return gan, zhi


# ════════════════════════════════════════════
#  节气精确时刻表 (UTC+8)
# ════════════════════════════════════════════
_JIEQI_EXACT = {
    # 2023 年节气 (月, 日, 时)
    2023: {"小寒": (1, 5, 23), "立春": (2, 4, 10), "惊蛰": (3, 6, 4),
           "清明": (4, 5, 9),  "立夏": (5, 6, 2),  "芒种": (6, 6, 6),
           "小暑": (7, 7, 16), "立秋": (8, 8, 2),  "白露": (9, 8, 5),
           "寒露": (10, 8, 21),"立冬": (11, 8, 0), "大雪": (12, 7, 17)},
    # 2024 年节气 (月, 日, 时)
    2024: {"小寒": (1, 6, 4),  "立春": (2, 4, 17), "惊蛰": (3, 5, 10),
           "清明": (4, 4, 15), "立夏": (5, 5, 8),  "芒种": (6, 5, 12),
           "小暑": (7, 6, 22), "立秋": (8, 7, 8),  "白露": (9, 7, 11),
           "寒露": (10, 8, 3), "立冬": (11, 7, 6),  "大雪": (12, 6, 23)},
    # 2025 年节气 (月, 日, 时)
    2025: {"小寒": (1, 5, 10), "立春": (2, 3, 22), "惊蛰": (3, 5, 16),
           "清明": (4, 4, 20), "立夏": (5, 5, 13), "芒种": (6, 5, 17),
           "小暑": (7, 7, 4),  "立秋": (8, 7, 13), "白露": (9, 7, 17),
           "寒露": (10, 8, 8), "立冬": (11, 7, 12), "大雪": (12, 7, 5)},
}

# 节气日期近似值 (用于没有精确数据的年份)
_JIEQI_FALLBACK = {"小寒": (1, 6), "立春": (2, 4), "惊蛰": (3, 6),
                    "清明": (4, 5), "立夏": (5, 6), "芒种": (6, 6),
                    "小暑": (7, 7), "立秋": (8, 8), "白露": (9, 8),
                    "寒露": (10, 9),"立冬": (11, 8),"大雪": (12, 7)}


def _get_jieqi(year: int, name: str) -> tuple[int, int, int]:
    """返回 (月, 日, 时)，无精确数据时返回近似日期(hour=0)"""
    if year in _JIEQI_EXACT and name in _JIEQI_EXACT[year]:
        return _JIEQI_EXACT[year][name]
    m, d = _JIEQI_FALLBACK.get(name, (1, 1))
    return (m, d, 0)


def year_pillar_gz(year: int, month: int = 1, day: int = 1, hour: int = 0) -> tuple[str, str]:
    """年柱干支。以立春精确时刻为界，立春前仍属上年"""
    lc_m, lc_d, lc_h = _get_jieqi(year, "立春")
    # 在立春时刻之前 → 属于上一年
    if (month < lc_m or (month == lc_m and day < lc_d) or
        (month == lc_m and day == lc_d and hour < lc_h)):
        year -= 1
    base = 4  # 1984 = 甲子年
    t = (year - base) % 60
    return TIAN_GAN[t % 10], DI_ZHI[t % 12]


def calc_bazi(year: int, month: int, day: int, hour: int, gender: str = "男") -> dict:
    """输入公历年月日时 + 性别 → 八字排盘

    Returns:
        dict: 包含四柱、日主、十神、五行统计等信息
    """
    d = date(year, month, day)

    # 年柱
    y_gan, y_zhi = year_pillar_gz(year, month, day, hour)
    shengxiao = SHENGXIAO[DI_ZHI.index(y_zhi)]

    # 月柱
    m_gan, m_zhi = _find_month_gz(month, day, y_gan, hour, year)

    # 日柱
    d_gan, d_zhi = gan_zhi_day(d)
    ri_zhu = d_gan  # 日主

    # 时柱
    h_gan, h_zhi = _find_hour_gz(hour, d_gan)

    # 十神
    pillars = [
        {"name": "年柱", "gan": y_gan, "zhi": y_zhi,
         "shishen": _shishen(y_gan, ri_zhu),
         "zhi_shishen": _shishen(y_zhi, ri_zhu)},
        {"name": "月柱", "gan": m_gan, "zhi": m_zhi,
         "shishen": _shishen(m_gan, ri_zhu),
         "zhi_shishen": _shishen(m_zhi, ri_zhu)},
        {"name": "日柱", "gan": d_gan, "zhi": d_zhi,
         "shishen": "日主",
         "zhi_shishen": _shishen(d_zhi, ri_zhu)},
        {"name": "时柱", "gan": h_gan, "zhi": h_zhi,
         "shishen": _shishen(h_gan, ri_zhu),
         "zhi_shishen": _shishen(h_zhi, ri_zhu)},
    ]

    # 五行统计
    wx_count = _count_wuxing(pillars)

    # 纳音
    nayin = _nayin(gan_zhi_day(d))
    nayin2 = _nayin((y_gan, y_zhi))

    return {
        "method": "bazi",
        "birth": f"{year}年{month}月{day}日 {hour}时",
        "gender": gender,
        "year_pillar": {"gan": y_gan, "zhi": y_zhi, "nayin": nayin2},
        "month_pillar": {"gan": m_gan, "zhi": m_zhi},
        "day_pillar": {"gan": d_gan, "zhi": d_zhi, "nayin": nayin},
        "hour_pillar": {"gan": h_gan, "zhi": h_zhi},
        "ri_zhu": ri_zhu,
        "ri_zhu_wx": WU_XING.get(ri_zhu, ""),
        "shengxiao": shengxiao,
        "pillars": pillars,
        "wuxing": wx_count,
        "summary": f"日主{ri_zhu}({WU_XING.get(ri_zhu, '')})，"
                   f"生于{m_gan}{m_zhi}月，年柱{y_gan}{y_zhi}({nayin2})。",
    }


def _shishen(tg_or_dz: str, ri_zhu: str) -> str:
    """判断十神关系"""
    wx = WU_XING.get(tg_or_dz, "")
    ri_wx = WU_XING.get(ri_zhu, "")
    if not wx or not ri_wx:
        return ""

    yin = GAN_YIN.get(tg_or_dz) if tg_or_dz in GAN_YIN else DZ_YIN.get(tg_or_dz, True)

    # wx 与 ri_wx 的生克方向判断（wx = 该柱天干/地支的五行, ri_wx = 日主五行）
    # SHENG_WO: 生我者 → 如果 ri 生 wx → 我生 → 食伤
    # WO_SHENG: 我生者 → 如果 wx 生 ri → 生我 → 印
    # KE_WO: 克我者 → 如果 ri 克 wx → 我克 → 财
    # WO_KE: 我克者 → 如果 wx 克 ri → 克我 → 官杀
    if wx == ri_wx:
        # 同类：同阴阳 = 比肩，异阴阳 = 劫财
        return "比肩" if yin == GAN_YIN.get(ri_zhu, True) else "劫财"
    if ri_wx == WO_SHENG.get(wx, ""):
        # wx生ri → 生我者为印
        return "偏印" if yin == GAN_YIN.get(ri_zhu, True) else "正印"
    if ri_wx == SHENG_WO.get(wx, ""):
        # ri生wx → 我生者为食伤
        return "食神" if yin == GAN_YIN.get(ri_zhu, True) else "伤官"
    if ri_wx == WO_KE.get(wx, ""):
        # wx克ri → 克我者为官杀
        return "七杀" if yin == GAN_YIN.get(ri_zhu, True) else "正官"
    if ri_wx == KE_WO.get(wx, ""):
        # ri克wx → 我克者为财
        return "偏财" if yin == GAN_YIN.get(ri_zhu, True) else "正财"
    return ""


def _count_wuxing(pillars: list) -> dict:
    """统计八字中的五行数量"""
    counts = {"木": 0, "火": 0, "土": 0, "金": 0, "水": 0}
    for p in pillars:
        wx1 = WU_XING.get(p["gan"], "")
        wx2 = WU_XING.get(p["zhi"], "")
        if wx1: counts[wx1] += 1
        if wx2: counts[wx2] += 1
    return counts


# ── 纳音（六十甲子纳音表）──
NAYIN_TABLE = [
    "海中金", "炉中火", "大林木", "路旁土", "剑锋金", "山头火",
    "涧下水", "城头土", "白蜡金", "杨柳木", "泉中水", "屋上土",
    "霹雳火", "松柏木", "流年水", "砂中金", "山下火", "平地木",
    "壁上土", "金箔金", "覆灯火", "天河水", "大驿土", "钗钏金",
    "桑柘木", "柘榴木", "大海水", "石榴木", "大海水",
]

NAYIN_SHORT = [
    "海中金", "炉中火", "大林木", "路旁土", "剑锋金", "山头火",
    "涧下水", "城头土", "白蜡金", "杨柳木", "泉中水", "屋上土",
    "霹雳火", "松柏木", "流年水", "砂中金", "山下火", "平地木",
    "壁上土", "金箔金", "覆灯火", "天河水", "大驿土", "钗钏金",
    "桑柘木", "柘榴木", "大海水", "石榴木", "大海水", "大海水",
    "大海水", "大海水", "大海水", "大海水", "大海水", "大海水",
    "大海水", "大海水", "大海水", "大海水", "大海水", "大海水",
    "大海水", "大海水", "大海水", "大海水", "大海水", "大海水",
    "大海水", "大海水", "大海水", "大海水", "大海水", "大海水",
    "大海水", "大海水", "大海水", "大海水", "大海水", "大海水",
]

# 用简单版本
NAYIN = ["海中金","炉中火","大林木","路旁土","剑锋金","山头火",
         "涧下水","城头土","白蜡金","杨柳木","泉中水","屋上土",
         "霹雳火","松柏木","流年水","砂中金","山下火","平地木",
         "壁上土","金箔金","覆灯火","天河水","大驿土","钗钏金",
         "桑柘木","柘榴木","大海水","石榴木","大海水","大海水",
         "大海水","大海水","大海水","大海水","大海水","大海水",
         "大海水","大海水","大海水","大海水","大海水","大海水",
         "大海水","大海水","大海水","大海水","大海水","大海水",
         "大海水","大海水","大海水","大海水","大海水","大海水",
         "大海水","大海水","大海水","大海水","大海水","大海水"]


def _nayin(gz: tuple[str, str]) -> str:
    """干支 → 纳音"""
    gan, zhi = gz
    g_idx = TIAN_GAN.index(gan)
    z_idx = DI_ZHI.index(zhi)
    # 六十甲子序号
    idx = (g_idx * 6 + z_idx) % 60
    # 每两个干支共享一个纳音
    return NAYIN[(idx // 2) % 30] if idx < 60 else ""


# ════════════════════════════════════════════
#  大运排盘
# ════════════════════════════════════════════

def calc_dayun(year: int, month: int, day: int, gender: str, year_gan: str, month_gan: str, month_zhi: str) -> dict:
    """
    计算大运
    阳年男/阴年女 → 顺排; 阴年男/阳年女 → 逆排
    起运年龄 = 到下一/上一节气的天数 / 3
    """
    is_yang = GAN_YIN.get(year_gan, True)
    is_male = gender == "男"
    forward = (is_yang and is_male) or (not is_yang and not is_male)

    # 月柱干支序号
    mg_idx = TIAN_GAN.index(month_gan)
    mz_idx = DI_ZHI.index(month_zhi)

    # 计算起运年龄 (到下一/上一节气的日差)
    _, start_age = _calc_qiyun(year, month, day, forward)

    steps = []
    for i in range(8):  # 排出8步大运
        if forward:
            mg_next = (mg_idx + i + 1) % 10
            mz_next = (mz_idx + i + 1) % 12
        else:
            mg_next = (mg_idx - i - 1) % 10
            mz_next = (mz_idx - i - 1) % 12
        age_start = start_age + i * 10
        steps.append({
            "age": f"{age_start}-{age_start+9}",
            "gan": TIAN_GAN[mg_next],
            "zhi": DI_ZHI[mz_next],
        })

    return {
        "start_age": start_age,
        "direction": "顺排" if forward else "逆排",
        "steps": steps,
    }


def _calc_qiyun(year: int, month: int, day: int, forward: bool) -> tuple[str, int]:
    """计算起运节气和年龄"""
    from datetime import date, timedelta

    # 更精确的节令日期 (月, 日)
    jie_map = [
        (1, 5), (2, 4), (3, 6), (4, 5), (5, 6), (6, 7),
        (7, 8), (8, 8), (9, 8), (10, 9), (11, 8), (12, 7),
    ]

    if forward:
        # 找下一个节
        for jm, jd in jie_map:
            if jm > month or (jm == month and jd > day):
                jie_date = date(year, jm, jd)
                birth = date(year, month, day)
                diff = (jie_date - birth).days
                return f"{jm}月{jd}日(下一节)", max(1, round(diff / 3))
        # 跨年
        jie_date = date(year + 1, 1, 5)
        birth = date(year, month, day)
        diff = (jie_date - birth).days
        return f"次年1月5日(立春)", max(1, round(diff / 3))
    else:
        # 找上一个节
        for i in range(len(jie_map) - 1, -1, -1):
            jm, jd = jie_map[i]
            if jm < month or (jm == month and jd < day):
                jie_date = date(year, jm, jd)
                birth = date(year, month, day)
                diff = (birth - jie_date).days
                return f"{jm}月{jd}日(上一节)", max(1, round(diff / 3))
        # 跨年
        jie_date = date(year - 1, 12, 7)
        birth = date(year, month, day)
        diff = (birth - jie_date).days
        return f"前年12月7日(大雪)", max(1, round(diff / 3))


# ════════════════════════════════════════════
#  神煞系统
# ════════════════════════════════════════════

def calc_shensha(pillars: list[dict], ri_zhu: str, year_zhi: str) -> list[str]:
    """
    计算主要神煞
    返回: 存在的神煞名称列表
    """
    found = []
    ri_gan = ri_zhu
    ri_zhi = next((p["zhi"] for p in pillars if p["name"] == "日柱"), "")
    y_gan, y_zhi = "", year_zhi
    for p in pillars:
        if p["name"] == "年柱":
            y_gan = p["gan"]

    # 天乙贵人 (日干)
    tianyi_map = {
        "甲": ["丑", "未"], "乙": ["子", "申"], "丙": ["亥", "酉"],
        "丁": ["亥", "酉"], "戊": ["丑", "未"], "己": ["子", "申"],
        "庚": ["丑", "未"], "辛": ["午", "寅"], "壬": ["巳", "卯"],
        "癸": ["巳", "卯"],
    }
    for tz in tianyi_map.get(ri_gan, []):
        if any(p["zhi"] == tz for p in pillars):
            found.append("天乙贵人")
            break
    for tz in tianyi_map.get(y_gan, []):
        if any(p["zhi"] == tz for p in pillars):
            if "天乙贵人" not in found:
                found.append("天乙贵人")
            break

    # 文昌 (日干)
    wenchang_map = {
        "甲": "巳", "乙": "午", "丙": "申", "丁": "酉",
        "戊": "申", "己": "酉", "庚": "亥", "辛": "子",
        "壬": "寅", "癸": "卯",
    }
    wz = wenchang_map.get(ri_gan, "")
    if wz and any(p["zhi"] == wz for p in pillars):
        found.append("文昌")

    # 桃花 / 咸池 (日支)
    taohua_map = {
        "子": "酉", "丑": "午", "寅": "卯", "卯": "子",
        "辰": "酉", "巳": "午", "午": "卯", "未": "子",
        "申": "酉", "酉": "午", "戌": "卯", "亥": "子",
    }
    th = taohua_map.get(ri_zhi, "")
    if th and any(p["zhi"] == th for p in pillars):
        found.append("桃花")

    # 驿马 (日支)
    yima_map = {
        "子": "寅", "丑": "亥", "寅": "申", "卯": "巳",
        "辰": "寅", "巳": "亥", "午": "申", "未": "巳",
        "申": "寅", "酉": "亥", "戌": "申", "亥": "巳",
    }
    ym = yima_map.get(ri_zhi, "")
    if ym and any(p["zhi"] == ym for p in pillars):
        found.append("驿马")

    # 华盖 (日支)
    huagai_map = {
        "子": "辰", "丑": "丑", "寅": "戌", "卯": "未",
        "辰": "辰", "巳": "丑", "午": "戌", "未": "未",
        "申": "辰", "酉": "丑", "戌": "戌", "亥": "未",
    }
    hg = huagai_map.get(ri_zhi, "")
    if hg and any(p["zhi"] == hg for p in pillars):
        found.append("华盖")

    # 羊刃 (日干)
    yangren_map = {
        "甲": "卯", "乙": "寅", "丙": "午", "丁": "巳",
        "戊": "午", "己": "巳", "庚": "酉", "辛": "申",
        "壬": "子", "癸": "亥",
    }
    yr = yangren_map.get(ri_gan, "")
    if yr and any(p["zhi"] == yr for p in pillars):
        found.append("羊刃")

    # 天罗地网
    if y_zhi in ["辰", "巳"]:
        found.append("天罗")
    elif y_zhi in ["戌", "亥"]:
        found.append("地网")

    # 禄神 (日干)
    lushen_map = {
        "甲": "寅", "乙": "卯", "丙": "巳", "丁": "午",
        "戊": "巳", "己": "午", "庚": "申", "辛": "酉",
        "壬": "亥", "癸": "子",
    }
    ls = lushen_map.get(ri_gan, "")
    if ls and any(p["zhi"] == ls for p in pillars):
        found.append("禄神")

    # 将星 (日支)
    jiangxing_map = {
        "子": "子", "丑": "酉", "寅": "午", "卯": "卯",
        "辰": "子", "巳": "酉", "午": "午", "未": "卯",
        "申": "子", "酉": "酉", "戌": "午", "亥": "卯",
    }
    jx = jiangxing_map.get(ri_zhi, "")
    if jx and any(p["zhi"] == jx for p in pillars):
        found.append("将星")

    return found


# ════════════════════════════════════════════
#  更新后的排盘主函数
# ════════════════════════════════════════════

def calc_bazi(
    year: int, month: int, day: int, hour: int,
    gender: str = "男", minute: int = 0, lon: float = 120.0
) -> dict:
    """
    输入公历年月日时 + 性别 + 地点经度 → 八字全盘

    Args:
        year, month, day, hour: 公历时间 (北京时间)
        gender: "男" / "女"
        minute: 分钟数 (0-59)
        lon: 出生地经度 (°E)
    """
    from datetime import date
    from .solar_time import adjust_time_to_solar, format_offset, day_of_year

    d = date(year, month, day)

    # ── 真太阳时校正 ──
    solar_hour_i, solar_min_i = adjust_time_to_solar(year, month, day, hour, minute, lon)
    doy = day_of_year(year, month, day)
    offset_note = format_offset(lon, doy)

    # ── 四柱排盘 ──
    # 年柱（用精确立春时刻）
    y_gan, y_zhi = year_pillar_gz(year, month, day, hour)
    shengxiao = SHENGXIAO[DI_ZHI.index(y_zhi)]

    # 月柱（用精确节气时刻 + 原始年月日时，不用太阳时）
    m_gan, m_zhi = _find_month_gz(month, day, y_gan, hour, year)

    # 日柱 (用原始日期)
    d_gan, d_zhi = gan_zhi_day(d)
    ri_zhu = d_gan

    # 时柱 (用本地时间，真太阳时仅作参考)
    # 晚子时(23:00+): 日柱仍属当日，但时干须取次日天干
    hour_day_gan = d_gan
    if hour >= 23:
        hour_day_gan = TIAN_GAN[(TIAN_GAN.index(d_gan) + 1) % 10]
    h_gan, h_zhi = _find_hour_gz(hour, hour_day_gan)

    # ── 十神 ──
    pillars = [
        {"name": "年柱", "gan": y_gan, "zhi": y_zhi,
         "shishen": _shishen(y_gan, ri_zhu),
         "zhi_shishen": _shishen(y_zhi, ri_zhu)},
        {"name": "月柱", "gan": m_gan, "zhi": m_zhi,
         "shishen": _shishen(m_gan, ri_zhu),
         "zhi_shishen": _shishen(m_zhi, ri_zhu)},
        {"name": "日柱", "gan": d_gan, "zhi": d_zhi,
         "shishen": "日主",
         "zhi_shishen": _shishen(d_zhi, ri_zhu)},
        {"name": "时柱", "gan": h_gan, "zhi": h_zhi,
         "shishen": _shishen(h_gan, ri_zhu),
         "zhi_shishen": _shishen(h_zhi, ri_zhu)},
    ]

    # ── 五行统计 ──
    wx_count = _count_wuxing(pillars)

    # ── 纳音 ──
    nayin_day = _nayin(gan_zhi_day(d))
    nayin_year = _nayin((y_gan, y_zhi))

    # ── 大运 ──
    dayun = calc_dayun(year, month, day, gender, y_gan, m_gan, m_zhi)

    # ── 神煞 ──
    shensha = calc_shensha(pillars, ri_zhu, y_zhi)

    # ── 概要 ──
    is_yang = GAN_YIN.get(ri_zhu, True)
    ri_wx = WU_XING.get(ri_zhu, "")
    yin_yang = "阳" if is_yang else "阴"

    # 日主强弱简评
    strength = "身强" if wx_count.get(ri_wx, 0) >= 2 else "身弱"

    # 身强/身弱取用神方向
    if strength == "身强":
        yong_shen = f"宜{'克泄' if ri_wx in ['金','木'] else '克泄耗'}"
    else:
        yong_shen = f"宜生扶({SHENG_WO.get(ri_wx, '')}或{ri_wx})"

    summary = (
        f"日主{ri_zhu}({ri_wx}{yin_yang}命)，{strength}。"
        f"{yong_shen}。"
        f"{offset_note}。"
    )

    return {
        "method": "bazi",
        "birth": f"{year}年{month}月{day}日 {hour}:{minute:02d}",
        "gender": gender,
        "solar_adjusted": f"{int(solar_hour_i)}:{int(solar_min_i):02d}",
        "solar_note": offset_note,
        "year_pillar": {"gan": y_gan, "zhi": y_zhi, "nayin": nayin_year},
        "month_pillar": {"gan": m_gan, "zhi": m_zhi},
        "day_pillar": {"gan": d_gan, "zhi": d_zhi, "nayin": nayin_day},
        "hour_pillar": {"gan": h_gan, "zhi": h_zhi},
        "ri_zhu": ri_zhu,
        "ri_zhu_wx": ri_wx,
        "ri_zhu_yy": yin_yang,
        "shengxiao": shengxiao,
        "pillars": pillars,
        "wuxing": wx_count,
        "dayun": dayun,
        "shensha": shensha,
        "summary": summary,
    }
