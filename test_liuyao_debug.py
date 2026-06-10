import sys; sys.path.insert(0,'backend')
from divination.liuyao import cast_liuyao

tests = [
    ([7,7,7,7,7,7], "乾为天"),
    ([8,8,8,8,8,8], "坤为地"),
    ([6,7,7,7,7,7], "天风姤"),
    ([7,7,7,7,7,9], "乾为天"),  # 上爻老阳, 本卦仍是乾
    ([6,9,7,8,7,8], "?"),
]
for vs, exp in tests:
    r = cast_liuyao(coin_values=vs)
    g = r.ben_gua
    print(f"{vs} → {g['name']:8s} 宫={g['palace']} 世={g['shi_pos']} 应={g['ying_pos']}")
    for l in g['lines']:
        mv = ' ○' if l['is_moving'] else '  '
        print(f"  爻{l['position']}: {l['dizhi']:2s} {l['liuqin']:4s} {l['liushou']:4s} {'世' if l['is_shi'] else '应' if l['is_ying'] else '  '}{mv}")
    print()
