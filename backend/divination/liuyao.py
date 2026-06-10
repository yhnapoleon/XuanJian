"""六爻装卦引擎
三枚铜钱摇六次 → 定阴阳老变 → 装卦（世应/六亲/六兽/纳甲）
"""
import random
from datetime import datetime, date
from dataclasses import dataclass, field
from divination.meihua import HEXAGRAM_NAMES, BAGUA

# ═══════════════════════════════════════════
# 五行
# ═══════════════════════════════════════════
WUXING = ["木", "火", "土", "金", "水"]

# 天干 → 五行
TIANGAN_WX = {
    "甲": "木", "乙": "木", "丙": "火", "丁": "火",
    "戊": "土", "己": "土", "庚": "金", "辛": "金",
    "壬": "水", "癸": "水",
}

# 地支 → 五行
DIZHI_WX = {
    "子": "水", "丑": "土", "寅": "木", "卯": "木",
    "辰": "土", "巳": "火", "午": "火", "未": "土",
    "申": "金", "酉": "金", "戌": "土", "亥": "水",
}

# 五行生克关系
WX_BIRTH = {"木": "火", "火": "土", "土": "金", "金": "水", "水": "木"}
WX_DESTROY = {"木": "土", "土": "水", "水": "火", "火": "金", "金": "木"}

# 六亲: (卦宫五行, 爻地支五行) → 六亲名
def get_liuqin(gong_wx: str, yao_dz: str) -> str:
    """根据卦宫五行和爻地支，返回六亲名"""
    yao_wx = DIZHI_WX.get(yao_dz)
    if not yao_wx:
        return "?"
    if gong_wx == yao_wx:
        return "兄弟"
    if WX_BIRTH.get(gong_wx) == yao_wx:
        return "子孙"
    if WX_BIRTH.get(yao_wx) == gong_wx:
        return "父母"
    if WX_DESTROY.get(gong_wx) == yao_wx:
        return "妻财"
    if WX_DESTROY.get(yao_wx) == gong_wx:
        return "官鬼"
    return "?"

# 六兽: 日干 → 初爻六兽
LIUSHOU_ORDER = ["青龙", "朱雀", "勾陈", "螣蛇", "白虎", "玄武"]
LIUSHOU_START = {
    "甲": "青龙", "乙": "青龙",
    "丙": "朱雀", "丁": "朱雀",
    "戊": "勾陈",
    "己": "螣蛇",
    "庚": "白虎", "辛": "白虎",
    "壬": "玄武", "癸": "玄武",
}


# ═══════════════════════════════════════════
# 64卦纳甲数据: {卦名: {palace, wx, shi_pos, lines: [{position, dizhi}, ...]}}
# 地支规则: 上卦三爻取上卦纳甲, 下卦三爻取下卦纳甲
# 八宫卦序：每宫8卦，八纯→一世→二世→三世→四世→五世→游魂→归魂
# ═══════════════════════════════════════════

# 八卦上下卦纳甲地支 (初爻→三爻 或 四爻→六爻)
_NAJIA_DZ = {
    "乾": {"lower": ["子", "寅", "辰"], "upper": ["午", "申", "戌"]},
    "坎": {"lower": ["寅", "辰", "午"], "upper": ["申", "戌", "子"]},
    "艮": {"lower": ["辰", "午", "申"], "upper": ["戌", "子", "寅"]},
    "震": {"lower": ["子", "寅", "辰"], "upper": ["午", "申", "戌"]},
    "巽": {"lower": ["丑", "亥", "酉"], "upper": ["未", "巳", "卯"]},
    "离": {"lower": ["卯", "丑", "亥"], "upper": ["酉", "未", "巳"]},
    "兑": {"lower": ["巳", "卯", "丑"], "upper": ["亥", "酉", "未"]},
    "坤": {"lower": ["未", "巳", "卯"], "upper": ["丑", "亥", "酉"]},
}

# 64卦完整表: {宫名: {wx, hexagrams: [(卦名, 上卦, 下卦, 世位), ...]}}
# 世位: 1-6为初至六爻, 游魂=4(四爻), 归魂=3(三爻)
_HEXAGRAM_TABLE = {
    "乾": {"wx": "金", "hexagrams": [
        ("乾为天",   "乾", "乾", 6),
        ("天风姤",   "乾", "巽", 1),
        ("天山遁",   "乾", "艮", 2),
        ("天地否",   "乾", "坤", 3),
        ("风地观",   "巽", "坤", 4),
        ("山地剥",   "艮", "坤", 5),
        ("火地晋",   "离", "坤", 4),  # 游魂
        ("火天大有", "离", "乾", 3),  # 归魂
    ]},
    "坎": {"wx": "水", "hexagrams": [
        ("坎为水",   "坎", "坎", 6),
        ("水泽节",   "坎", "兑", 1),
        ("水雷屯",   "坎", "震", 2),
        ("水火既济", "坎", "离", 3),
        ("泽火革",   "兑", "离", 4),
        ("雷火丰",   "震", "离", 5),
        ("地火明夷", "坤", "离", 4),
        ("地水师",   "坤", "坎", 3),
    ]},
    "艮": {"wx": "土", "hexagrams": [
        ("艮为山",   "艮", "艮", 6),
        ("山火贲",   "艮", "离", 1),
        ("山天大畜", "艮", "乾", 2),
        ("山泽损",   "艮", "兑", 3),
        ("火泽睽",   "离", "兑", 4),
        ("天泽履",   "乾", "兑", 5),
        ("风泽中孚", "巽", "兑", 4),
        ("风山渐",   "巽", "艮", 3),
    ]},
    "震": {"wx": "木", "hexagrams": [
        ("震为雷",   "震", "震", 6),
        ("雷地豫",   "震", "坤", 1),
        ("雷水解",   "震", "坎", 2),
        ("雷风恒",   "震", "巽", 3),
        ("地风升",   "坤", "巽", 4),
        ("水风井",   "坎", "巽", 5),
        ("泽风大过", "兑", "巽", 4),
        ("泽雷随",   "兑", "震", 3),
    ]},
    "巽": {"wx": "木", "hexagrams": [
        ("巽为风",   "巽", "巽", 6),
        ("风天小畜", "巽", "乾", 1),
        ("风火家人", "巽", "离", 2),
        ("风雷益",   "巽", "震", 3),
        ("天雷无妄", "乾", "震", 4),
        ("火雷噬嗑", "离", "震", 5),
        ("山雷颐",   "艮", "震", 4),
        ("山风蛊",   "艮", "巽", 3),
    ]},
    "离": {"wx": "火", "hexagrams": [
        ("离为火",   "离", "离", 6),
        ("火山旅",   "离", "艮", 1),
        ("火风鼎",   "离", "巽", 2),
        ("火水未济", "离", "坎", 3),
        ("山水蒙",   "艮", "坎", 4),
        ("风水涣",   "巽", "坎", 5),
        ("天水讼",   "乾", "坎", 4),
        ("天火同人", "乾", "离", 3),
    ]},
    "坤": {"wx": "土", "hexagrams": [
        ("坤为地",   "坤", "坤", 6),
        ("地雷复",   "坤", "震", 1),
        ("地泽临",   "坤", "兑", 2),
        ("地天泰",   "坤", "乾", 3),
        ("雷天大壮", "震", "乾", 4),
        ("泽天夬",   "兑", "乾", 5),
        ("水天需",   "坎", "乾", 4),
        ("水地比",   "坎", "坤", 3),
    ]},
    "兑": {"wx": "金", "hexagrams": [
        ("兑为泽",   "兑", "兑", 6),
        ("泽水困",   "兑", "坎", 1),
        ("泽地萃",   "兑", "坤", 2),
        ("泽山咸",   "兑", "艮", 3),
        ("水山蹇",   "坎", "艮", 4),
        ("地山谦",   "坤", "艮", 5),
        ("雷山小过", "震", "艮", 4),
        ("雷泽归妹", "震", "兑", 3),
    ]},
}

HCT_NAJIA = {}


def _build_najia():
    """构建64卦纳甲表 — 用 trigram-based 纳甲规则"""
    for gong_name, info in _HEXAGRAM_TABLE.items():
        wx = info["wx"]
        for gua_name, shang_gua, xia_gua, shi_pos in info["hexagrams"]:
            # 世应: 世+n+3隔三位 → 应; 超过6回卷
            ying_pos = shi_pos + 3 if shi_pos <= 3 else shi_pos - 3
            # 下卦三爻地支 + 上卦三爻地支
            xia_dz = _NAJIA_DZ[xia_gua]["lower"]
            shang_dz = _NAJIA_DZ[shang_gua]["upper"]
            dz = [xia_dz[0], xia_dz[1], xia_dz[2], shang_dz[0], shang_dz[1], shang_dz[2]]

            HCT_NAJIA[gua_name] = {
                "palace": gong_name,
                "wx": wx,
                "shi_pos": shi_pos,
                "ying_pos": ying_pos,
                "lines": [{"position": i + 1, "dizhi": d} for i, d in enumerate(dz)],
            }


_build_najia()


# ═══════════════════════════════════════════
# 起卦（三枚铜钱摇六次）
# ═══════════════════════════════════════════

@dataclass
class YaoLine:
    """单爻"""
    position: int        # 1-6，初爻到上爻
    coin_result: list[int]  # 三枚铜钱结果 [正, 正, 反] = [正面, 正面, 反面]
    type: str            # 老阳/少阳/少阴/老阴
    is_moving: bool      # 是否动爻
    value: int           # 0=阴, 1=阳
    label: str           # 初/二/三/四/五/上


@dataclass
class LiuyaoResult:
    """六爻起卦结果"""
    method: str = "liuyao"
    # 本卦六爻
    lines: list[dict] = field(default_factory=list)
    # 变卦六爻
    bian_lines: list[dict] = field(default_factory=list)
    # 动爻位置
    moving_lines: list[int] = field(default_factory=list)
    # 日干支（用于安六兽）
    ri_gan: str = ""
    ri_zhi: str = ""
    # 装卦结果
    ben_gua: dict | None = None
    bian_gua: dict | None = None
    # 伏神: [{liuqin, dizhi, wuxing, from_pos, attach_to}, ...]
    fushen: list[dict] = field(default_factory=list)


def _line_type(value: int) -> str:
    """根据爻值返回类型名称"""
    return {6: "老阴", 7: "少阳", 8: "少阴", 9: "老阳"}.get(value, "少阳")


def _throw_coins() -> list[int]:
    """掷三枚铜钱，1=阳面(正面), 0=阴面(反面)"""
    return [random.randint(0, 1) for _ in range(3)]


def _coins_to_line(coins: list[int]) -> tuple[str, bool, int]:
    """
    三枚铜钱 → 爻类型
    3阳 = 老阳 (○) moving yang → 变阴
    2阳1阴 = 少阴 (⚋) stable yin
    1阳2阴 = 少阳 (⚊) stable yang
    3阴 = 老阴 (×) moving yin → 变阳
    """
    yang_count = sum(coins)
    if yang_count == 0:
        return ("老阴", True, 6)
    elif yang_count == 1:
        return ("少阳", False, 7)
    elif yang_count == 2:
        return ("少阴", False, 8)
    else:
        return ("老阳", True, 9)


YAO_LABELS = ["初", "二", "三", "四", "五", "上"]
YAO_SYMBOLS = {
    "老阳": "○", "少阳": "⚊", "少阴": "⚋", "老阴": "×",  # coin result
    "yang": "⚊", "yin": "⚋",
}


def cast_liuyao(ri_gan: str = None, ri_zhi: str = None, coin_values: list[int] | None = None) -> LiuyaoResult:
    """
    六爻摇卦：掷六次，从初爻到上爻
    ri_gan/ri_zhi: 日干支（不传则用今天的）
    """
    if not ri_gan or not ri_zhi:
        ri_gan, ri_zhi = _today_ganzhi()

    result = LiuyaoResult(ri_gan=ri_gan, ri_zhi=ri_zhi)

    use_external = coin_values and len(coin_values) == 6

    for i in range(6):
        if use_external:
            value = coin_values[i]
            is_moving = value in (6, 9)
            yao_type = _line_type(value)
            coins = [1, 1, 1]  # placeholder
        else:
            coins = _throw_coins()
            yao_type, is_moving, value = _coins_to_line(coins)
        result.lines.append({
            "position": i + 1,
            "coin_result": coins,
            "type": yao_type,
            "is_moving": is_moving,
            "value": value,
            "label": YAO_LABELS[i],
        })
        if is_moving:
            result.moving_lines.append(i + 1)

    # 生成变卦爻线
    for line in result.lines:
        bl = dict(line)
        if line["is_moving"]:
            if line["value"] == 6:
                bl["value"] = 7
                bl["type"] = "少阳"
            elif line["value"] == 9:
                bl["value"] = 8
                bl["type"] = "少阴"
            bl["is_moving"] = False
        result.bian_lines.append(bl)

    # 装卦
    result.ben_gua = install_hexagram(result.lines, ri_gan)
    result.fushen = _get_fushen(result.ben_gua["name"])
    if result.moving_lines:
        # 变卦六亲必须用本卦宫五行，而非变卦自身宫五行
        result.bian_gua = install_hexagram(result.bian_lines, ri_gan,
                                           gong_wx_override=result.ben_gua["wx"])

    return result


def install_hexagram(lines: list[dict], ri_gan: str, gong_wx_override: str = None) -> dict:
    """
    装卦：确定卦名 → 安世应 → 纳地支 → 定六亲 → 安六兽 → 挂伏神
    gong_wx_override: 变卦装卦时，传本卦的宫五行（变卦六亲继承本卦宫五行）
    """
    # 生成上卦下卦键（从下到上，初→上）
    # value: 6/8→阴(0), 7/9→阳(1)
    bit = lambda v: 1 if v % 2 == 1 else 0
    shang_gua_val = sum((1 << (i - 3)) * bit(lines[i]["value"]) for i in range(3, 6))
    xia_gua_val = sum((1 << i) * bit(lines[i]["value"]) for i in range(3))

    xia_map = {0b000: 8, 0b001: 7, 0b010: 6, 0b011: 2, 0b100: 4, 0b101: 3, 0b110: 5, 0b111: 1}
    shang = xia_map.get(shang_gua_val, 8)
    xia = xia_map.get(xia_gua_val, 8)

    # 卦名
    gua_name = HEXAGRAM_NAMES.get((shang, xia), f"{BAGUA[shang]['name']}{BAGUA[xia]['name']}")

    # 获取纳甲数据
    najia = HCT_NAJIA.get(gua_name)
    if not najia:
        # 兜底：用八纯卦规则
        najia = _fallback_najia(shang, xia, gua_name)

    # 构建每条爻线的完整信息
    # 变卦继承本卦宫五行
    effective_wx = gong_wx_override if gong_wx_override else najia["wx"]
    installed_lines = []
    for i, line in enumerate(lines):
        pos = i + 1
        dz = najia["lines"][i]["dizhi"]
        lq = get_liuqin(effective_wx, dz)
        ls = _get_liushou(ri_gan, pos)

        installed_lines.append({
            **line,
            "dizhi": dz,
            "liuqin": lq,
            "liushou": ls,
            "is_shi": pos == najia["shi_pos"],
            "is_ying": pos == najia["ying_pos"],
        })

    # 挂伏神到对应爻下
    fushen_list = _compute_fushen(gua_name)
    for fs in fushen_list:
        attach_pos = fs["attach_to"]
        if 1 <= attach_pos <= 6:
            installed_lines[attach_pos - 1]["fushen"] = {
                "liuqin": fs["liuqin"],
                "dizhi": fs["dizhi"],
                "wuxing": fs["wuxing"],
            }

    return {
        "name": gua_name,
        "palace": najia["palace"],
        "wx": najia["wx"],
        "shi_pos": najia["shi_pos"],
        "ying_pos": najia["ying_pos"],
        "shang_gua": {"number": shang, **BAGUA[shang]},
        "xia_gua": {"number": xia, **BAGUA[xia]},
        "lines": installed_lines,
        "fushen": fushen_list,
    }


def _compute_fushen(gua_name: str) -> list[dict]:
    """
    寻伏神: 本卦缺失的六亲 -> 回溯本宫首卦找对应爻
    返回 [{liuqin, dizhi, wuxing, from_position, attach_to}, ...]
    """
    najia = HCT_NAJIA.get(gua_name)
    if not najia:
        return []

    palace = najia["palace"]
    palace_info = _HEXAGRAM_TABLE.get(palace)
    if not palace_info:
        return []

    # 本宫首卦 (八纯卦)
    base_gua_name = palace_info["hexagrams"][0][0]
    base_najia = HCT_NAJIA.get(base_gua_name)
    if not base_najia:
        return []

    base_wx = base_najia["wx"]

    # 首卦的全部六亲
    base_liuqin_map = {}  # liuqin -> {position, dizhi}
    for line_info in base_najia["lines"]:
        pos = line_info["position"]
        dz = line_info["dizhi"]
        lq = get_liuqin(base_wx, dz)
        if lq not in base_liuqin_map:
            base_liuqin_map[lq] = {"position": pos, "dizhi": dz}

    # 本卦已有的六亲
    current_liuqins = set()
    for line_info in najia["lines"]:
        dz = line_info["dizhi"]
        lq = get_liuqin(najia["wx"], dz)
        current_liuqins.add(lq)

    # 缺失六亲 -> 伏神
    result = []
    for lq, info in base_liuqin_map.items():
        if lq not in current_liuqins:
            # 八纯卦出双父母, 不飞不伏
            if lq == "\u7236\u6bcd" and gua_name == base_gua_name:
                continue
            fushen_wx = DIZHI_WX.get(info["dizhi"], "?")
            result.append({
                "liuqin": lq,
                "dizhi": info["dizhi"],
                "wuxing": fushen_wx,
                "from_position": info["position"],
                "attach_to": info["position"],
            })

    return sorted(result, key=lambda x: x["attach_to"])


def _get_fushen(gua_name: str) -> list[dict]:
    """公开接口: 获取卦的伏神列表"""
    return _compute_fushen(gua_name)


def _fallback_najia(shang: int, xia: int, gua_name: str) -> dict:
    """无法匹配纳甲表时的兜底"""
    gong = {1: "乾", 2: "兑", 3: "离", 4: "震", 5: "巽", 6: "坎", 7: "艮", 8: "坤"}
    wx_map = {"乾": "金", "兑": "金", "离": "火", "震": "木", "巽": "木", "坎": "水", "艮": "土", "坤": "土"}
    dz_map = {
        1: ["子", "寅", "辰", "午", "申", "戌"],
        2: ["巳", "卯", "丑", "亥", "酉", "未"],
        3: ["卯", "丑", "亥", "酉", "未", "巳"],
        4: ["子", "寅", "辰", "午", "申", "戌"],
        5: ["丑", "亥", "酉", "未", "巳", "卯"],
        6: ["寅", "辰", "午", "申", "戌", "子"],
        7: ["辰", "午", "申", "戌", "子", "寅"],
        8: ["未", "巳", "卯", "丑", "亥", "酉"],
    }
    g = gong.get(shang, "乾")
    return {
        "palace": g, "wx": wx_map.get(g, "金"),
        "shi_pos": 6, "ying_pos": 3,
        "lines": [{"position": i+1, "dizhi": d} for i, d in enumerate(dz_map.get(shang, dz_map[1]))],
    }


def _get_liushou(ri_gan: str, pos: int) -> str:
    """根据日干和爻位确定六兽"""
    start = LIUSHOU_START.get(ri_gan, "青龙")
    start_idx = LIUSHOU_ORDER.index(start)
    idx = (start_idx + pos - 1) % 6
    return LIUSHOU_ORDER[idx]


def _today_ganzhi() -> tuple[str, str]:
    """获取今天的日干支（简化算法）"""
    # 基准: 2026-01-01 = 甲辰日
    base = date(2026, 1, 1)
    today = date.today()
    delta = (today - base).days

    gan = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"]
    zhi = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]

    # 基准: 2026-01-01 = 甲辰日 (辰=第4, 非第0)
    return gan[delta % 10], zhi[(4 + delta) % 12]
