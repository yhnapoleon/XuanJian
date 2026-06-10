"""验证 64 卦 JSON 文件内容一致性
1. 文件名中的 trigram 是否与 JSON name 字段匹配
2. JSON 内部数据是否对应正确的卦（爻辞等）
"""
import sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
from pathlib import Path

KB = Path(r"C:\Users\13736\.qclaw\workspace\xuanjian\knowledge_base")
ZHOUYI = KB / "zhouyi"

# 64卦标准名 (上卦, 下卦)
from sys import path as sp
sp.insert(0, str(Path(__file__).parent / "backend"))
from divination.meihua import HEXAGRAM_NAMES, BAGUA

# Build lookup: 卦名 → (上卦编号, 下卦编号)
NAME_TO_PAIR = {name: (s, x) for (s, x), name in HEXAGRAM_NAMES.items()}

errors = 0
warns = 0

print("=" * 70)
print("  全量 64 卦文件内容验证")
print("=" * 70)

for fpath in sorted(ZHOUYI.glob("*.json"), key=lambda p: int(p.stem.split("_")[0])):
    with open(fpath, "r", encoding="utf-8") as f:
        data = json.load(f)
    
    fname = fpath.name
    hex_num = data.get("number", 0)
    json_name = data.get("name", "")
    shang_name = data.get("shang_gua", "")
    xia_name = data.get("xia_gua", "")
    
    # 1. 文件名序号 vs JSON 序号
    expected_num = int(fname.split("_")[0])
    num_ok = hex_num == expected_num
    
    # 2. JSON name 是否在 HEXAGRAM_NAMES 中
    if json_name not in NAME_TO_PAIR:
        print(f"  ❌ {fname}: name={json_name!r} 不在64卦名表中")
        errors += 1
        continue
    
    expected_pair = NAME_TO_PAIR[json_name]
    expected_shang = BAGUA[expected_pair[0]]["name"]
    expected_xia = BAGUA[expected_pair[1]]["name"]
    
    # 3. JSON 中 shang_gua/xia_gua 是否与标准匹配
    shang_ok = shang_name == expected_shang
    xia_ok = xia_name == expected_xia
    
    # 4. 验证一个关键爻辞防止内部张冠李戴
    yaoci = data.get("yao_ci", [])
    first_yao_text = yaoci[0].get("text", "") if yaoci else ""
    
    # 标志检查：乾为天初爻应该是"潜龙勿用"，坤为地初爻应该是"履霜坚冰至"
    markers = {
        "乾为天": {"yao": "潜龙勿用", "pos": "初九"},
        "坤为地": {"yao": "履霜", "pos": "初六"},
        "地水师": {"yao": "师出以律", "pos": "初六"},
        "雷风恒": {"yao": "浚恒", "pos": "初六"},
        "山水蒙": {"yao": "发蒙", "pos": "初六"},
        "地山谦": {"yao": "谦谦", "pos": "初六"},
    }
    marker_check = ""
    if json_name in markers:
        m = markers[json_name]
        pos_m = yaoci[0].get("position", "")
        if m["yao"] in first_yao_text and pos_m == m["pos"]:
            marker_check = f" ✅ 初爻指纹验证({m['yao']})"
        else:
            marker_check = f" ⚠️  初爻指纹失败! pos={pos_m} text[:10]={first_yao_text[:10]}"
            errors += 1

    # 输出
    icon = "✅" if (num_ok and shang_ok and xia_ok) else "❌"
    detail = f"  {icon} {fname} → JSON: {json_name}({shang_name}{xia_name})"
    if not num_ok:
        detail += f" [序号不匹配: JSON={hex_num}]"
        errors += 1
    if not shang_ok:
        detail += f" [上卦错: JSON={shang_name}, 期望={expected_shang}]"
        errors += 1
    if not xia_ok:
        detail += f" [下卦错: JSON={xia_name}, 期望={expected_xia}]"
        errors += 1
    
    detail += marker_check
    print(detail)

# 5. 检查 HEXAGRAM_NAMES 中是否有未覆盖的卦
print(f"\n{'='*70}")
covered = set()
for fpath in ZHOUYI.glob("*.json"):
    with open(fpath, "r", encoding="utf-8") as f:
        data = json.load(f)
    covered.add(data.get("name", ""))
    
missing = set(NAME_TO_PAIR.keys()) - covered
extra = covered - set(NAME_TO_PAIR.keys())
if missing:
    print(f"  ❌ JSON缺失卦: {missing}")
    errors += len(missing)
if extra:
    print(f"  ⚠️  JSON多余卦名: {extra}")
    warns += len(extra)
if not missing and not extra:
    print("  ✅ 64卦全部覆盖")

print(f"\n  errors={errors}  warns={warns}")
print("=" * 70)
