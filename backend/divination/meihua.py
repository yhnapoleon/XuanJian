"""梅花易数起卦算法"""
import random
from datetime import datetime
from dataclasses import dataclass, field


# 八卦：乾兑离震巽坎艮坤
BAGUA = {
    1: {"name": "乾", "symbol": "☰", "nature": "天", "element": "金", "direction": "西北"},
    2: {"name": "兑", "symbol": "☱", "nature": "泽", "element": "金", "direction": "西"},
    3: {"name": "离", "symbol": "☲", "nature": "火", "element": "火", "direction": "南"},
    4: {"name": "震", "symbol": "☳", "nature": "雷", "element": "木", "direction": "东"},
    5: {"name": "巽", "symbol": "☴", "nature": "风", "element": "木", "direction": "东南"},
    6: {"name": "坎", "symbol": "☵", "nature": "水", "element": "水", "direction": "北"},
    7: {"name": "艮", "symbol": "☶", "nature": "山", "element": "土", "direction": "东北"},
    8: {"name": "坤", "symbol": "☷", "nature": "地", "element": "土", "direction": "西南"},
}

# 64卦序（上卦, 下卦 → 卦名）
HEXAGRAM_NAMES = {
    (1, 1): "乾为天", (8, 8): "坤为地", (6, 4): "水雷屯", (7, 6): "山水蒙",
    (6, 1): "水天需", (1, 6): "天水讼", (8, 6): "地水师", (6, 8): "水地比",
    (5, 1): "风天小畜", (1, 2): "天泽履", (8, 1): "地天泰", (1, 8): "天地否",
    (1, 3): "天火同人", (3, 1): "火天大有", (8, 7): "地山谦", (4, 8): "雷地豫",
    (2, 4): "泽雷随", (7, 5): "山风蛊", (8, 2): "地泽临", (5, 8): "风地观",
    (3, 4): "火雷噬嗑", (7, 3): "山火贲", (7, 8): "山地剥", (8, 4): "地雷复",
    (1, 4): "天雷无妄", (7, 1): "山天大畜", (7, 4): "山雷颐", (2, 5): "泽风大过",
    (6, 6): "坎为水", (3, 3): "离为火", (2, 7): "泽山咸", (4, 5): "雷风恒",
    (1, 7): "天山遁", (4, 1): "雷天大壮", (3, 8): "火地晋", (8, 3): "地火明夷",
    (5, 3): "风火家人", (3, 2): "火泽睽", (6, 7): "水山蹇", (4, 6): "雷水解",
    (7, 2): "山泽损", (5, 4): "风雷益", (2, 1): "泽天夬", (1, 5): "天风姤",
    (2, 8): "泽地萃", (8, 5): "地风升", (2, 6): "泽水困", (6, 5): "水风井",
    (2, 3): "泽火革", (3, 5): "火风鼎", (4, 4): "震为雷", (7, 7): "艮为山",
    (5, 7): "风山渐", (4, 2): "雷泽归妹", (4, 3): "雷火丰", (3, 7): "火山旅",
    (5, 5): "巽为风", (2, 2): "兑为泽", (5, 6): "风水涣", (6, 2): "水泽节",
    (5, 2): "风泽中孚", (4, 7): "雷山小过", (6, 3): "水火既济", (3, 6): "火水未济",
}

# 卦序数 → (上卦, 下卦) 反向映射
HEXAGRAM_NUMBER_MAP = {}
for (shang, xia), name in HEXAGRAM_NAMES.items():
    # 计算卦序数（伏羲64卦序简版：上卦编码*8 + 下卦编码的某种映射）
    pass


@dataclass
class HexagramResult:
    """起卦结果"""
    ben_gua: dict          # {name, number, shang_gua, xia_gua, yao_lines}
    hu_gua: dict | None    # 互卦
    bian_gua: dict | None  # 变卦
    dong_yao: list[int]    # 动爻列表


def _number_to_gua(num: int) -> int:
    """1-8 数字映射到八卦（先天八卦数：乾1兑2离3震4巽5坎6艮7坤8）"""
    return ((num - 1) % 8) + 1


def _num_to_yao(num: int) -> int:
    """数字映射到动爻 1-6"""
    return ((num - 1) % 6) + 1


def _get_yao_lines(shang: int, xia: int, dong: list[int] | None = None) -> list[dict]:
    """生成六爻线（0=阴爻, 1=阳爻）—— 统一底→顶存储"""
    # 八卦爻线底→顶: 乾☰(111) 兑☱(110) 离☲(101) 震☳(100) 巽☴(011) 坎☵(010) 艮☶(001) 坤☷(000)
    gua_yao_map = {
        1: [1, 1, 1],  # 乾☰
        2: [1, 1, 0],  # 兑☱
        3: [1, 0, 1],  # 离☲
        4: [1, 0, 0],  # 震☳
        5: [0, 1, 1],  # 巽☴
        6: [0, 1, 0],  # 坎☵
        7: [0, 0, 1],  # 艮☶
        8: [0, 0, 0],  # 坤☷
    }
    dong = dong or []
    xia_lines = gua_yao_map[xia]  # 下卦三爻（初、二、三）
    shang_lines = gua_yao_map[shang]  # 上卦三爻（四、五、上）

    lines = xia_lines + shang_lines  # 从下到上：初、二、三、四、五、上
    result = []
    for i, val in enumerate(lines):
        yao_idx = i + 1
        result.append({
            "position": yao_idx,
            "value": val,                    # 0=阴, 1=阳
            "is_dong": yao_idx in dong,
            "label": ["初", "二", "三", "四", "五", "上"][i],
        })
    return result


def _build_gua(shang: int, xia: int, dong: list[int] | None = None) -> dict:
    """构建卦象数据"""
    key = (shang, xia)
    name = HEXAGRAM_NAMES.get(key, f"{BAGUA[shang]['name']}{BAGUA[xia]['name']}")
    symbol = f"{BAGUA[shang]['symbol']}{BAGUA[xia]['symbol']}"  # ☰☰ 乾为天
    return {
        "name": name,
        "symbol": symbol,
        "shang_gua": {"number": shang, **BAGUA[shang]},
        "xia_gua": {"number": xia, **BAGUA[xia]},
        "yao_lines": _get_yao_lines(shang, xia, dong),
    }


def cast_by_number(n1: int, n2: int, n3: int) -> HexagramResult:
    """
    数字起卦法
    n1 → 上卦（除以8取余）
    n2 → 下卦（除以8取余）
    n3 → 动爻（除以6取余）
    """
    shang = _number_to_gua(n1)
    xia = _number_to_gua(n2)
    dong = [_num_to_yao(n3)]

    # 互卦：本卦二三四爻为下卦，三四五爻为上卦
    lines = _get_yao_lines(shang, xia)
    hu_xia = _derive_gua_from_lines([lines[1], lines[2], lines[3]])
    hu_shang = _derive_gua_from_lines([lines[2], lines[3], lines[4]])

    # 变卦：动爻阴阳反转
    bian_xia, bian_shang = _derive_bian_gua(shang, xia, dong)

    bian_gua = _build_gua(bian_shang, bian_xia) if dong else None
    hu_gua = _build_gua(hu_shang, hu_xia)

    return HexagramResult(
        ben_gua=_build_gua(shang, xia, dong),
        hu_gua=hu_gua,
        bian_gua=bian_gua,
        dong_yao=dong,
    )


def _derive_gua_from_lines(lines: list[dict]) -> int:
    """从三爻线推导八卦编号（底→顶顺序）"""
    pattern = tuple(l["value"] for l in lines)
    gua_map = {
        (1, 1, 1): 1,  # 乾
        (1, 1, 0): 2,  # 兑
        (1, 0, 1): 3,  # 离
        (1, 0, 0): 4,  # 震
        (0, 1, 1): 5,  # 巽
        (0, 1, 0): 6,  # 坎
        (0, 0, 1): 7,  # 艮
        (0, 0, 0): 8,  # 坤
    }
    return gua_map.get(pattern, 8)


def _derive_bian_gua(shang: int, xia: int, dong: list[int]) -> tuple[int, int]:
    """根据动爻推导变卦的上下卦"""
    new_xia = xia
    new_shang = shang

    for d in dong:
        flipped = _flip_line_at(shang, xia, d)
        new_shang, new_xia = flipped

    return new_xia, new_shang


def _flip_line_at(shang: int, xia: int, pos: int) -> tuple[int, int]:
    """翻转指定位置的爻（1-3 下卦，4-6 上卦），返回新上下卦"""
    gua_yao_map = {
        1: [1, 1, 1], 2: [1, 1, 0], 3: [1, 0, 1], 4: [1, 0, 0],
        5: [0, 1, 1], 6: [0, 1, 0], 7: [0, 0, 1], 8: [0, 0, 0],
    }
    rev_map = {
        (1, 1, 1): 1, (1, 1, 0): 2, (1, 0, 1): 3, (1, 0, 0): 4,
        (0, 1, 1): 5, (0, 1, 0): 6, (0, 0, 1): 7, (0, 0, 0): 8,
    }

    if pos <= 3:
        lines = list(gua_yao_map[xia])
        lines[pos - 1] ^= 1  # 底→顶顺序，pos直接映射索引
        return shang, rev_map.get(tuple(lines), xia)
    else:
        lines = list(gua_yao_map[shang])
        lines[pos - 4] ^= 1  # pos=4→idx0(初爻), pos=6→idx2(上爻)
        return rev_map.get(tuple(lines), shang), xia


def cast_by_time() -> HexagramResult:
    """时间起卦：年月日时各取其数"""
    now = datetime.now()
    return cast_by_number(now.year, now.month, now.day)


def cast_by_random() -> HexagramResult:
    """随机起卦"""
    return cast_by_number(
        random.randint(1, 999),
        random.randint(1, 999),
        random.randint(1, 999),
    )


# ════════════════════════════════════════════
#  梅花易数 - 体用生克分析
# ════════════════════════════════════════════

WX_RELATION = {
    ("木", "火"): ("生", "泄气"),  # 体生用=泄气
    ("木", "土"): ("克", "耗财"),  # 体克用=耗财
    ("木", "金"): ("被克", "受制"),  # 用克体=受制
    ("木", "水"): ("受生", "得助"),  # 用生体=得助
    ("木", "木"): ("比和", "比和"),  # 体用同=比和
    ("火", "土"): ("生", "泄气"), ("火", "金"): ("克", "耗财"),
    ("火", "水"): ("被克", "受制"), ("火", "木"): ("受生", "得助"),
    ("火", "火"): ("比和", "比和"),
    ("土", "金"): ("生", "泄气"), ("土", "水"): ("克", "耗财"),
    ("土", "木"): ("被克", "受制"), ("土", "火"): ("受生", "得助"),
    ("土", "土"): ("比和", "比和"),
    ("金", "水"): ("生", "泄气"), ("金", "木"): ("克", "耗财"),
    ("金", "火"): ("被克", "受制"), ("金", "土"): ("受生", "得助"),
    ("金", "金"): ("比和", "比和"),
    ("水", "木"): ("生", "泄气"), ("水", "火"): ("克", "耗财"),
    ("水", "土"): ("被克", "受制"), ("水", "金"): ("受生", "得助"),
    ("水", "水"): ("比和", "比和"),
}


def analyze_tiyong(ben_gua: dict, dong_yao: list[int]) -> dict:
    """
    分析体用生克
    体卦 = 无动爻的卦, 用卦 = 有动爻的卦
    ID = 1-8 representing 乾兑离震巽坎艮坤
    """
    shang = ben_gua.get("shang_gua", {})
    xia = ben_gua.get("xia_gua", {})
    shang_id = shang.get("number", 1)
    xia_id = xia.get("number", 1)
    shang_wx = shang.get("element", "")
    xia_wx = xia.get("element", "")

    if dong_yao and dong_yao[0] >= 4:
        # 动爻在上卦 → 体=下卦, 用=上卦
        ti = {"name": xia.get("name", ""), "element": xia_wx, "gua_id": xia_id}
        yong = {"name": shang.get("name", ""), "element": shang_wx, "gua_id": shang_id}
    else:
        # 动爻在下卦或无动爻 → 体=上卦, 用=下卦
        ti = {"name": shang.get("name", ""), "element": shang_wx, "gua_id": shang_id}
        yong = {"name": xia.get("name", ""), "element": xia_wx, "gua_id": xia_id}

    key = (ti["element"], yong["element"])
    rel_type, judgment = WX_RELATION.get(key, ("未知", ""))

    # 体用分析详细解读
    detail = _build_tiyong_detail(ti, yong, rel_type)

    return {
        "ti": ti,
        "yong": yong,
        "relation": rel_type,
        "judgment": judgment,
        "detail": detail,
    }


def _build_tiyong_detail(ti: dict, yong: dict, rel_type: str) -> str:
    """构建体用分析详情"""
    if rel_type == "受生":
        return f"用卦{yong['name']}({yong['element']})生体卦{ti['name']}({ti['element']})，大吉。得外界助力，事有贵人相助，称为吉卦。"
    elif rel_type == "比和":
        return f"体卦{ti['name']}({ti['element']})与用卦{yong['name']}({yong['element']})五行相同，比和之象。内外和谐，平稳发展，主吉。"
    elif rel_type == "克":
        return f"体卦{ti['name']}({ti['element']})克用卦{yong['name']}({yong['element']})。主动克制对方，可成但较费力，需付出代价，中吉。"
    elif rel_type == "生":
        return f"体卦{ti['name']}({ti['element']})生用卦{yong['name']}({yong['element']})，泄气之象。劳心费力，付出多回报少，主不吉，需谨慎。"
    elif rel_type == "被克":
        return f"用卦{yong['name']}({yong['element']})克体卦{ti['name']}({ti['element']})，受制。外界压力大，事有阻碍，主凶，宜等待时机。"
    return "无法判断。"
