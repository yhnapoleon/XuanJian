"""
六爻纳甲完整装卦引擎
包含: 八卦纳甲、世应、六亲、六兽、旬空、月破、日辰月建
"""
from datetime import date
from typing import Any

from divination.meihua import HEXAGRAM_NAMES

# ── 八卦数据 (self-contained, 不依赖 meihua) ──
BAGUA = {
    1: {"number": 1, "name": "乾", "symbol": "☰", "nature": "天", "element": "金"},
    2: {"number": 2, "name": "兑", "symbol": "☱", "nature": "泽", "element": "金"},
    3: {"number": 3, "name": "离", "symbol": "☲", "nature": "火", "element": "火"},
    4: {"number": 4, "name": "震", "symbol": "☳", "nature": "雷", "element": "木"},
    5: {"number": 5, "name": "巽", "symbol": "☴", "nature": "风", "element": "木"},
    6: {"number": 6, "name": "坎", "symbol": "☵", "nature": "水", "element": "水"},
    7: {"number": 7, "name": "艮", "symbol": "☶", "nature": "山", "element": "土"},
    8: {"number": 8, "name": "坤", "symbol": "☷", "nature": "地", "element": "土"},
}

# 卦名 → 上下卦信息
GUA_BY_NAME = {}
for _snum, _sg in BAGUA.items():
    for _xnum, _xg in BAGUA.items():
        name = f"{_sg['name']}{_xg['name']}"
        if _sg["name"] == _xg["name"]:
            name = f"{_sg['name']}为{_sg['nature']}"
        GUA_BY_NAME[name] = {"name": name, "shang_gua": _sg, "xia_gua": _xg,
                               "shang_num": _snum, "xia_num": _xnum}

# 补充《周易》正式卦名别名，如“天风姤”“地水师”。
# 上面的自生成名称只包含“乾巽”这类八卦简称，六爻主流程返回的是正式卦名。
for (_snum, _xnum), _name in HEXAGRAM_NAMES.items():
    GUA_BY_NAME[_name] = {
        "name": _name,
        "shang_gua": BAGUA[_snum],
        "xia_gua": BAGUA[_xnum],
        "shang_num": _snum,
        "xia_num": _xnum,
    }

TAI_GAN = "甲乙丙丁戊己庚辛壬癸"
DI_ZHI = "子丑寅卯辰巳午未申酉戌亥"
WU_XING = {
    "甲": "木", "乙": "木", "丙": "火", "丁": "火",
    "戊": "土", "己": "土", "庚": "金", "辛": "金",
    "壬": "水", "癸": "水",
    "子": "水", "丑": "土", "寅": "木", "卯": "木",
    "辰": "土", "巳": "火", "午": "火", "未": "土",
    "申": "金", "酉": "金", "戌": "土", "亥": "水",
}

# ── 八个纯卦的纳甲 ──
# 每卦六爻 (从初爻到上爻) 的纳甲干支
NAJIA: dict[str, list[dict]] = {
    "乾": [
        {"gan": "甲", "zhi": "子", "name": "初爻"},
        {"gan": "甲", "zhi": "寅", "name": "二爻"},
        {"gan": "甲", "zhi": "辰", "name": "三爻"},
        {"gan": "壬", "zhi": "午", "name": "四爻"},
        {"gan": "壬", "zhi": "申", "name": "五爻"},
        {"gan": "壬", "zhi": "戌", "name": "上爻"},
    ],
    "坎": [
        {"gan": "戊", "zhi": "寅", "name": "初爻"},
        {"gan": "戊", "zhi": "辰", "name": "二爻"},
        {"gan": "戊", "zhi": "午", "name": "三爻"},
        {"gan": "戊", "zhi": "申", "name": "四爻"},
        {"gan": "戊", "zhi": "戌", "name": "五爻"},
        {"gan": "戊", "zhi": "子", "name": "上爻"},
    ],
    "艮": [
        {"gan": "丙", "zhi": "辰", "name": "初爻"},
        {"gan": "丙", "zhi": "午", "name": "二爻"},
        {"gan": "丙", "zhi": "申", "name": "三爻"},
        {"gan": "丙", "zhi": "戌", "name": "四爻"},
        {"gan": "丙", "zhi": "子", "name": "五爻"},
        {"gan": "丙", "zhi": "寅", "name": "上爻"},
    ],
    "震": [
        {"gan": "庚", "zhi": "子", "name": "初爻"},
        {"gan": "庚", "zhi": "寅", "name": "二爻"},
        {"gan": "庚", "zhi": "辰", "name": "三爻"},
        {"gan": "庚", "zhi": "午", "name": "四爻"},
        {"gan": "庚", "zhi": "申", "name": "五爻"},
        {"gan": "庚", "zhi": "戌", "name": "上爻"},
    ],
    "巽": [
        {"gan": "辛", "zhi": "丑", "name": "初爻"},
        {"gan": "辛", "zhi": "亥", "name": "二爻"},
        {"gan": "辛", "zhi": "酉", "name": "三爻"},
        {"gan": "辛", "zhi": "未", "name": "四爻"},
        {"gan": "辛", "zhi": "巳", "name": "五爻"},
        {"gan": "辛", "zhi": "卯", "name": "上爻"},
    ],
    "离": [
        {"gan": "己", "zhi": "卯", "name": "初爻"},
        {"gan": "己", "zhi": "丑", "name": "二爻"},
        {"gan": "己", "zhi": "亥", "name": "三爻"},
        {"gan": "己", "zhi": "酉", "name": "四爻"},
        {"gan": "己", "zhi": "未", "name": "五爻"},
        {"gan": "己", "zhi": "巳", "name": "上爻"},
    ],
    "坤": [
        {"gan": "乙", "zhi": "未", "name": "初爻"},
        {"gan": "乙", "zhi": "巳", "name": "二爻"},
        {"gan": "乙", "zhi": "卯", "name": "三爻"},
        {"gan": "癸", "zhi": "丑", "name": "四爻"},
        {"gan": "癸", "zhi": "亥", "name": "五爻"},
        {"gan": "癸", "zhi": "酉", "name": "上爻"},
    ],
    "兑": [
        {"gan": "丁", "zhi": "巳", "name": "初爻"},
        {"gan": "丁", "zhi": "卯", "name": "二爻"},
        {"gan": "丁", "zhi": "丑", "name": "三爻"},
        {"gan": "丁", "zhi": "亥", "name": "四爻"},
        {"gan": "丁", "zhi": "酉", "name": "五爻"},
        {"gan": "丁", "zhi": "未", "name": "上爻"},
    ],
}

# ── 八宫卦序表 (每宫第一卦为本宫纯卦) ──
GONG_XU = {
    "乾": ["乾", "姤", "遁", "否", "观", "剥", "晋", "大有"],
    "兑": ["兑", "困", "萃", "咸", "蹇", "谦", "小过", "归妹"],
    "离": ["离", "旅", "鼎", "未济", "蒙", "涣", "讼", "同人"],
    "震": ["震", "豫", "解", "恒", "升", "井", "大过", "随"],
    "巽": ["巽", "小畜", "家人", "益", "无妄", "噬嗑", "颐", "蛊"],
    "坎": ["坎", "节", "屯", "既济", "革", "丰", "明夷", "师"],
    "艮": ["艮", "贲", "大畜", "损", "睽", "履", "中孚", "渐"],
    "坤": ["坤", "复", "临", "泰", "大壮", "夬", "需", "比"],
}

# 世爻位置: 每宫8卦的世爻位置 (1-indexed, 从上起=6)
SHI_YAO_POS = [6, 1, 2, 3, 4, 5, 4, 3]

# 六亲: 本宫五行为我
GONG_WX = {
    "乾": "金", "兑": "金",
    "离": "火",
    "震": "木", "巽": "木",
    "坎": "水",
    "艮": "土", "坤": "土",
}

# 六兽 (按日干排): 甲乙→青龙, 丙丁→朱雀, 戊→勾陈, 己→腾蛇, 庚辛→白虎, 壬癸→玄武
def _liushou_by_rigan(ri_gan: str) -> list[str]:
    idx = TAI_GAN.index(ri_gan)
    order = ["青龙", "朱雀", "勾陈", "腾蛇", "白虎", "玄武"]
    start_map = {"甲": 0, "乙": 0, "丙": 1, "丁": 1,
                 "戊": 2, "己": 3, "庚": 4, "辛": 4, "壬": 5, "癸": 5}
    start = start_map.get(ri_gan, 0)
    return [order[(start + i) % 6] for i in range(6)]


def find_gong(gua_name: str) -> str:
    """找到卦所属的宫"""
    for gong, guas in GONG_XU.items():
        if gua_name in guas:
            return gong
    return "乾"  # fallback


def find_shi_ying(gua_name: str) -> tuple[int, int]:
    """返回 (世爻位置, 应爻位置), 1-indexed 从初爻=1到上爻=6"""
    for gong, guas in GONG_XU.items():
        if gua_name in guas:
            idx = guas.index(gua_name)
            shi = SHI_YAO_POS[idx]
            ying = (shi + 3 - 1) % 6 + 1
            return shi, ying
    return 1, 4  # fallback


def calc_liuqin(gua_name: str, najia_data: list[dict]) -> list[str]:
    """计算六亲 (每一爻对宫五行的生克)"""
    gong = find_gong(gua_name)
    gong_wx = GONG_WX.get(gong, "金")

    WX_SHENG_WO = {"木": "水", "火": "木", "土": "火", "金": "土", "水": "金"}
    WX_WO_SHENG = {"木": "火", "火": "土", "土": "金", "金": "水", "水": "木"}
    WX_KE_WO = {"木": "金", "火": "水", "土": "木", "金": "火", "水": "土"}
    WX_WO_KE = {"木": "土", "火": "金", "土": "水", "金": "木", "水": "火"}

    # 天干阴阳
    gan_yang = {g: i % 2 == 0 for i, g in enumerate(TAI_GAN)}

    results = []
    for yao in najia_data:
        yao_wx = WU_XING.get(yao["gan"], "")
        if yao_wx == gong_wx:
            yin = gan_yang.get(yao["gan"], True)
            gong_gan = GONG_XU[gong][0]  # 本宫首卦名
            # 用宫的首卦天干判断宫五行阴阳
            gong_yang = True  # approximate
            results.append("兄弟" if yin == gong_yang else "劫财")
        elif gong_wx == WX_SHENG_WO.get(yao_wx, ""):
            results.append("父母")
        elif gong_wx == WX_WO_SHENG.get(yao_wx, ""):
            results.append("子孙")
        elif gong_wx == WX_KE_WO.get(yao_wx, ""):
            results.append("官鬼")
        elif gong_wx == WX_WO_KE.get(yao_wx, ""):
            results.append("妻财")
        else:
            results.append("兄弟")

    return results


def get_xun_kong(ri_gan: str, ri_zhi: str) -> tuple[str, str]:
    """计算旬空 (当前旬的旬空二支)"""
    gan_idx = TAI_GAN.index(ri_gan)
    zhi_idx = DI_ZHI.index(ri_zhi)

    # 甲子旬 = 空戌亥, 甲戌=空申酉, 甲申=空午未, 甲午=空辰巳,
    # 甲辰=空寅卯, 甲寅=空子丑
    xun_idx = (gan_idx - zhi_idx) % 10
    xun_start = (xun_idx * 12 + zhi_idx) % 60  # 本旬起始的60甲子序号

    # 旬空二支
    xun_kong_map = {
        0: ("戌", "亥"),   # 甲子旬
        10: ("申", "酉"),  # 甲戌旬
        20: ("午", "未"),  # 甲申旬
        30: ("辰", "巳"),  # 甲午旬
        40: ("寅", "卯"),  # 甲辰旬
        50: ("子", "丑"),  # 甲寅旬
    }

    xun_start_60 = (TAI_GAN.index(ri_gan) * 6 + zhi_idx) % 60
    # 找所属旬
    for offset in range(0, 60, 10):
        if (xun_start_60 - offset) % 60 < 10:
            return xun_kong_map.get(offset, ("戌", "亥"))
    return ("戌", "亥")


def calc_yue_po(month_zhi: str) -> str:
    """月破 = 月建相冲地支"""
    chong_map = {
        "子": "午", "丑": "未", "寅": "申", "卯": "酉",
        "辰": "戌", "巳": "亥", "午": "子", "未": "丑",
        "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳",
    }
    return chong_map.get(month_zhi, "午")


def zhuanggua_full(
    gua_name: str,
    yao_vals: list[int],  # 6个爻值: 6=老阴, 7=少阳, 8=少阴, 9=老阳
    ri_gan: str, ri_zhi: str,   # 日辰干支
    yue_zhi: str,               # 月建地支
    gender: str = "男",
    question: str = "",
    lon: float = 120.0,
) -> dict:
    """
    完整装卦

    Returns:
        dict with ben_gua, bian_gua, moving_lines, lines, ri_chen, yue_jian, etc.
    """
    # ── 获取卦的上下卦 ──
    gua_info = GUA_BY_NAME.get(gua_name)
    if not gua_info:
        return {"error": "未知卦名"}

    shang = gua_info["shang_gua"]["name"]
    xia = gua_info["xia_gua"]["name"]

    # ── 纳甲 ──
    najia_shang = NAJIA.get(shang, [])
    najia_xia = NAJIA.get(xia, [])
    najia_all = najia_xia + najia_shang  # 初→上 (6个)

    # ── 世应 ──
    shi_pos, ying_pos = find_shi_ying(gua_name)

    # ── 六亲 ──
    liuqin = calc_liuqin(gua_name, najia_all)

    # ── 六兽 ──
    liushou = _liushou_by_rigan(ri_gan)

    # ── 旬空 ──
    xun_kong = get_xun_kong(ri_gan, ri_zhi)

    # ── 月破 ──
    yue_po = calc_yue_po(yue_zhi)

    # ── 动爻 ──
    moving = [i + 1 for i, v in enumerate(yao_vals) if v in (6, 9)]

    # ── 变卦 (之卦) ──
    bian_lines = list(yao_vals)
    for i, v in enumerate(yao_vals):
        if v == 6:
            bian_lines[i] = 7  # 老阴变少阳
        elif v == 9:
            bian_lines[i] = 8  # 老阳变少阴

    # ── 组装爻线数据 ──
    lines = []
    for i in range(6):
        pos = i + 1  # 1-indexed, 初=1
        y_vals = [""] * 6
        y_vals[i] = 6 if yao_vals[i] == 6 else 8 if yao_vals[i] == 8 else 7 if yao_vals[i] == 7 else 9

        na = najia_all[i]
        line_data = {
            "position": pos,
            "name": ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"][i],
            "gan": na["gan"],
            "zhi": na["zhi"],
            "value": yao_vals[i],
            "is_dong": yao_vals[i] in (6, 9),
            "liuqin": liuqin[i],
            "liushou": liushou[i],
            "is_shi": (pos == shi_pos),
            "is_ying": (pos == ying_pos),
            "is_xunkong": na["zhi"] in xun_kong,
            "is_yuepo": na["zhi"] == yue_po,
            "label": "",
            "bian_zhi": "",  # 变爻地支 (简化)
        }

        if line_data["is_dong"]:
            # 动爻地支: 阴阳互变
            orig_zhi = na["zhi"]
            zhi_idx = DI_ZHI.index(orig_zhi)
            # 老阳(9)变阴, 老阴(6)变阳 → 错卦地支配对
            line_data["bian_zhi"] = DI_ZHI[(zhi_idx + 6) % 12] if yao_vals[i] == 9 else DI_ZHI[(zhi_idx + 6) % 12]

        lines.append(line_data)

    # ── 用神建议 (根据性别和问题) ──
    yongshen = _suggest_yongshen(gender, question)

    return {
        "gua_name": gua_name,
        "shang_gua": shang,
        "xia_gua": xia,
        "gong": find_gong(gua_name),
        "gong_wx": GONG_WX.get(find_gong(gua_name), ""),
        "shi_pos": shi_pos,
        "ying_pos": ying_pos,
        "ri_gan": ri_gan,
        "ri_zhi": ri_zhi,
        "yue_zhi": yue_zhi,
        "xun_kong": list(xun_kong),
        "yue_po": yue_po,
        "liushou_order": liushou,
        "moving_lines": moving,
        "yongshen": yongshen,
        "lines": lines,
        "bian_gua": None,  # 需要根据动爻推变卦
        "summary": f"日辰{ri_gan}{ri_zhi}，月建{yue_zhi}月，"
                   f"卦属{find_gong(gua_name)}宫{WU_XING.get(GONG_WX.get(find_gong(gua_name),''),'')}，"
                   f"世爻{shi_pos}位，应爻{ying_pos}位。"
                   f"旬空{','.join(xun_kong)}，月破{yue_po}。"
                   f"动爻{len(moving)}个。"
                   f"建议取{'、'.join(yongshen)}为用神。"
    }


def _suggest_yongshen(gender: str, question: str) -> list[str]:
    """根据性别和问题推荐用神"""
    suggestions = []
    q = question.lower()

    if "官" in question or "事业" in question or "工作" in q or "升职" in q:
        suggestions.append("官鬼")
    if "财" in question or "钱" in q or "财运" in q or "投资" in q:
        suggestions.append("妻财")
    if "感情" in question or "婚姻" in q or "恋爱" in q or "对象" in q:
        if gender == "女":
            suggestions.append("官鬼")
        else:
            suggestions.append("妻财")
    if "健康" in question or "病" in q or "身体" in q:
        suggestions.append("子孙")
    if "父母" in question or "考" in q or "学业" in q or "文书" in q:
        suggestions.append("父母")
    if "子" in question or "孩子" in q:
        suggestions.append("子孙")
    if "兄弟" in question or "朋友" in q or "合作" in q:
        suggestions.append("兄弟")

    if not suggestions:
        suggestions.append("妻财" if gender == "男" else "官鬼")

    return suggestions


__all__ = ["zhuanggua_full", "find_gong", "find_shi_ying", "calc_liuqin",
           "get_xun_kong", "calc_yue_po", "NAJIA", "GONG_XU", "GONG_WX",
           "SHI_YAO_POS"]
