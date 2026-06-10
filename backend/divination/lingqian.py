"""灵签占辞引擎
随机抽取周易卦象，返回卦辞/彖传/大象/爻辞原文
"""
import json
import random
import os
import re
import sys
from dataclasses import dataclass

# Resolve knowledge_base path (dev: project_root, packaged: sys._MEIPASS)
def _resolve_base():
    # Dev: __file__ = .../backend/divination/lingqian.py → go up 3 levels
    dev_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    dev_path = os.path.join(dev_root, "knowledge_base", "zhouyi")
    if os.path.isdir(dev_path):
        return dev_path
    # Packaged: PyInstaller sys._MEIPASS
    pkg_path = os.path.join(getattr(sys, '_MEIPASS', ''), "knowledge_base", "zhouyi")
    if os.path.isdir(pkg_path):
        return pkg_path
    return dev_path  # last resort

BASE_DIR = _resolve_base()
DATA_CACHE: dict[int, dict] = {}


def _scan_gua_files() -> dict[int, str]:
    """扫描 knowledge_base/zhouyi/ 获取 {序号: 文件名}"""
    result = {}
    if not os.path.isdir(BASE_DIR):
        return result
    for fname in sorted(os.listdir(BASE_DIR)):
        m = re.match(r"^(\d+)_", fname)
        if m and fname.endswith(".json"):
            result[int(m.group(1))] = fname
    return result


GUA_FILES = _scan_gua_files()


def load_gua(n: int) -> dict | None:
    """加载第 n 卦的 JSON"""
    if n in DATA_CACHE:
        return DATA_CACHE[n]

    fname = GUA_FILES.get(n)
    if not fname:
        return None

    path = os.path.join(BASE_DIR, fname)
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            DATA_CACHE[n] = data
            return data
    except (FileNotFoundError, json.JSONDecodeError):
        return None


def draw_qian(question: str = "") -> dict:
    """抽取灵签：随机选一卦 + 随机选一爻"""
    available = list(GUA_FILES.keys())
    if not available:
        return _fallback()

    # 关键词匹配 → 缩小范围
    if question.strip():
        filtered = _filter_by_keywords(question)
        if filtered:
            available = [n for n in available if n in filtered]

    n = random.choice(available)
    data = load_gua(n)
    if not data:
        return _fallback()

    yaos = data.get("yao_ci", [])
    yao = random.choice(yaos) if yaos else None

    return _build_result(data, yao)


def draw_by_number(n: int) -> dict | None:
    """按卦序号查签"""
    data = load_gua(n)
    if not data:
        return None

    yaos = data.get("yao_ci", [])
    yao = random.choice(yaos) if yaos else None

    return _build_result(data, yao)


# 关键词 → 卦象映射 (64卦中与各主题高度相关的卦)
KEYWORD_GUA_MAP = {
    # 事业/职场
    "事业": [1, 2, 6, 7, 8, 11, 14, 15, 16, 17, 20, 26, 34, 35, 45, 46, 57, 58],
    "工作": [1, 2, 6, 7, 8, 11, 14, 15, 16, 17, 26, 34, 35, 45, 46],
    "面试": [1, 6, 7, 14, 16, 26, 35],
    "升职": [14, 16, 26, 34, 35, 46],
    # 财运
    "财运": [1, 3, 9, 10, 13, 24, 26, 27, 28, 29, 37, 39, 42, 43, 55, 56, 62],
    "钱": [3, 9, 10, 24, 26, 27, 28, 37, 42, 55, 56, 62],
    "投资": [3, 9, 10, 24, 26, 28, 42, 55, 56],
    # 感情
    "感情": [2, 4, 10, 14, 22, 31, 34, 44, 45, 46, 47, 54, 55, 58, 63],
    "婚姻": [2, 4, 10, 14, 22, 31, 44, 45, 47, 54, 63],
    "恋爱": [2, 4, 10, 14, 22, 45, 46, 55, 58, 63],
    # 健康
    "健康": [3, 4, 6, 13, 18, 22, 24, 27, 29, 32, 36, 37, 39, 44, 50, 62, 63, 64],
    "病": [3, 4, 6, 13, 18, 22, 24, 29, 36, 39, 44, 50, 62, 63, 64],
    # 学业/考试
    "学业": [1, 4, 6, 7, 12, 14, 16, 18, 20, 24, 25, 27, 29, 32, 42, 46, 60],
    "考试": [1, 4, 6, 7, 12, 14, 16, 18, 20, 24, 25, 27, 29, 46, 60],
    # 人际关系
    "朋友": [8, 9, 13, 14, 17, 20, 21, 22, 32, 37, 41, 44, 45, 58, 61],
    "合作": [8, 9, 13, 14, 17, 20, 37, 41, 45, 58, 61],
    # 家庭
    "家庭": [4, 10, 14, 17, 18, 20, 21, 22, 32, 37, 41, 44, 54, 55, 63],
    # 出行/变动
    "出行": [1, 3, 5, 6, 7, 8, 12, 14, 16, 17, 22, 23, 25, 37, 56],
    "变动": [3, 5, 7, 12, 14, 16, 17, 22, 23, 25, 37, 56],
    # 决策
    "选择": [1, 5, 6, 7, 10, 13, 18, 19, 21, 24, 25, 28, 37, 41, 48, 60],
    "决定": [1, 5, 6, 7, 10, 13, 18, 19, 21, 24, 25, 28, 37, 48, 60],
    # 诉讼/是非
    "诉讼": [6, 7, 12, 13, 18, 19, 21, 22, 24, 26, 29, 34, 44, 48, 51, 60, 61],
    "纠纷": [6, 7, 12, 13, 18, 19, 21, 22, 24, 26, 29, 48, 61],
}


def _filter_by_keywords(question: str) -> list[int] | None:
    """根据问题关键词返回相关卦象序号列表"""
    results = set()
    for keyword, gua_list in KEYWORD_GUA_MAP.items():
        if keyword in question:
            results.update(gua_list)
    return list(results) if results else None


def _build_result(data: dict, yao: dict | None) -> dict:
    """构建返回结构"""
    return {
        "qian_no": data.get("number", None),
        "gua_name": data.get("name", ""),
        "gua_ci": data.get("gua_ci", ""),
        "tuan_zhuan": data.get("tuan_zhuan", ""),
        "da_xiang": data.get("da_xiang", ""),
        "shang_gua": data.get("shang_gua", ""),
        "xia_gua": data.get("xia_gua", ""),
        "yao_line": yao.get("position", "") if yao else None,
        "yao_ci": yao.get("text", "") if yao else "",
        "yao_xiang": yao.get("xiao_xiang", "") if yao else "",
        "wangbi_zhu": yao.get("comment", "") if yao else "",
        "zhuxi_zhu": yao.get("zhuxi_note", "") if yao else "",
    }


def _fallback() -> dict:
    return {
        "gua_name": "乾为天",
        "gua_ci": "元亨利贞。",
        "tuan_zhuan": "大哉乾元，万物资始，乃统天。",
        "da_xiang": "天行健，君子以自强不息。",
        "shang_gua": "乾", "xia_gua": "乾",
        "yao_line": 1,
        "yao_ci": "潜龙勿用。",
        "yao_xiang": "阳在下也。",
    }
