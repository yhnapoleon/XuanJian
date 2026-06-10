"""
玄鉴分层知识检索器 — RAG for Divination

三层索引结构：
  Layer 1: method → 知识模块列表
  Layer 2: 占卜结果 → 具体知识键（卦名/星名/宫名…）
  Layer 3: 键 → 格式化知识文本

使用:
  retriever = get_retriever()
  ctx = retriever.retrieve(method, hexagram_data)
  # ctx 为可直接注入 LLM 上下文的格式化文本
"""
import json
from pathlib import Path
from typing import Optional

KB_ROOT = Path(__file__).parent.parent.parent / "knowledge_base"


class DivinationRetriever:
    """分层知识检索器"""

    # Layer 1: 方法 → 可检索的知识模块
    METHOD_MODULES = {
        "meihua": ["zhouyi_hexagram", "bagua_xiang"],
        "liuyao": ["zhouyi_hexagram", "liuyao_basics"],
        "lingqian": ["zhouyi_hexagram"],
        "bazi": ["bazi_basics"],
        "ziwei": ["ziwei_interpretation"],
    }

    def __init__(self):
        self._caches: dict[str, dict] = {}

    # ════════════════════════════════════════════
    # 公共入口
    # ════════════════════════════════════════════

    def retrieve(self, method: str, hexagram_data: dict, school: str | None = None) -> str:
        """
        根据占卜法和结果，检索所有相关知识。
        返回可直接注入 LLM 的格式化文本。
        """
        modules = self.METHOD_MODULES.get(method, [])
        if not modules:
            return ""

        parts: list[str] = []
        school_label = f" · {school}派" if school else ""
        parts.append(f"【穷观阵经阁 · 检索结果 — {method}{school_label}】\n"

                     "以下为经典原文与注疏，解读时请以卦象/星盘实际数据为主，古籍为辅：\n"
                     "⚠️ 每条引用必须附带白话解释，严禁只抛古籍原文。——穷观阵经阁令")
        for mod in modules:
            if method == "ziwei" and mod == "ziwei_interpretation":
                text = self._retrieve_ziwei_full(hexagram_data, school=school or "zhongzhou")
            else:
                text = self._retrieve_module(mod, hexagram_data)
            if text:
                parts.append(text)

        return "\n\n".join(parts) if len(parts) > 1 else ""

    # ════════════════════════════════════════════
    # 模块检索
    # ════════════════════════════════════════════

    def _retrieve_module(self, module: str, data: dict) -> str:
        if module == "zhouyi_hexagram":
            return self._retrieve_zhouyi(data)
        elif module == "bagua_xiang":
            return self._retrieve_bagua_xiang(data)
        elif module == "liuyao_basics":
            return self._retrieve_liuyao_basics(data)
        elif module == "bazi_basics":
            return self._retrieve_bazi_basics(data)
        elif module == "ziwei_interpretation":
            return self._retrieve_ziwei_full(data)
        return ""

    # ════════════════════════════════════════════
    # 周易卦辞爻辞（梅花/六爻/灵签共用）
    # ════════════════════════════════════════════

    def _retrieve_zhouyi(self, data: dict) -> str:
        """检索周易经传全文 + 王弼注 + 朱熹注"""
        gua_name = None

        # 尝试多种路径找到卦名
        # 路径1: data.ben_gua.name (梅花/六爻)
        ben_gua = data.get("ben_gua") or data.get("hexagram", {}).get("ben_gua")
        if ben_gua and isinstance(ben_gua, dict):
            gua_name = ben_gua.get("name")
        # 路径2: data.name (灵签)
        if not gua_name:
            gua_name = data.get("name")
        # 路径3: data.hexagram.name (灵签嵌套)
        if not gua_name and isinstance(data.get("hexagram"), dict):
            gua_name = data["hexagram"].get("name")

        if not gua_name:
            return ""

        # 加载卦象 JSON
        gua_json = self._find_gua_json(gua_name)
        if not gua_json:
            return f"（经检索，卦名「{gua_name}」在经阁中未找到对应原文。）"

        return self._format_zhouyi(gua_json)

    def _find_gua_json(self, gua_name: str) -> dict | None:
        """根据卦名查找 64 卦 JSON 文件"""
        # 先查缓存
        cache_key = f"gua_{gua_name}"
        if cache_key in self._caches:
            return self._caches[cache_key]

        zhouyi_dir = KB_ROOT / "zhouyi"
        # 遍历所有 JSON 文件，匹配 name 字段
        for fpath in zhouyi_dir.glob("*.json"):
            try:
                with open(fpath, "r", encoding="utf-8") as f:
                    data = json.load(f)
                if data.get("name") == gua_name:
                    self._caches[cache_key] = data
                    return data
            except Exception:
                continue

        # 兜底：通过 HEXAGRAM_NAMES 映射
        try:
            from divination.meihua import HEXAGRAM_NAMES
            for (shang, xia), name in HEXAGRAM_NAMES.items():
                if name == gua_name:
                    fpath = zhouyi_dir / f"{shang}_{xia}.json"
                    if fpath.exists():
                        with open(fpath, "r", encoding="utf-8") as f:
                            data = json.load(f)
                        self._caches[cache_key] = data
                        return data
        except Exception:
            pass

        return None

    @staticmethod
    def _format_zhouyi(gua_json: dict) -> str:
        """格式化卦象 JSON 为 LLM 可读文本"""
        lines = []

        name = gua_json.get("name", "")
        number = gua_json.get("number", "")
        lines.append(f"━━━ 《周易》第{number}卦 · {name} ━━━")

        # 出处标注
        source = gua_json.get("source", "")
        anno_srcs = gua_json.get("annotation_sources", [])
        if source:
            lines.append(f"\n📖 底本：{source}")
        if anno_srcs:
            lines.append(f"📖 注疏：{'、'.join(anno_srcs)}")

        gua_ci = gua_json.get("gua_ci", "")
        if gua_ci:
            lines.append(f"\n【卦辞】{gua_ci}")

        tuan = gua_json.get("tuan_zhuan", "")
        if tuan:
            lines.append(f"\n【彖传】{tuan}")

        da_xiang = gua_json.get("da_xiang", "")
        if da_xiang:
            lines.append(f"\n【大象】{da_xiang}")

        yaoci = gua_json.get("yao_ci", [])
        if yaoci:
            lines.append("\n【六爻爻辞及注疏】")
            for yao in yaoci:
                pos = yao.get("position", "?")
                text = yao.get("text", "")
                xiao_xiang = yao.get("xiao_xiang", "")
                comment = yao.get("comment", "")
                zhuxi = yao.get("zhuxi_note", "")

                lines.append(f"\n  {pos}：{text}")
                if xiao_xiang:
                    lines.append(f"    《小象》：{xiao_xiang}")
                if comment:
                    lines.append(f"    王弼注：{comment}")
                if zhuxi:
                    lines.append(f"    朱熹注：{zhuxi}")

        # 文言传（如有）
        wenyan = gua_json.get("wen_yan", "")
        if wenyan:
            lines.append(f"\n【文言传】{wenyan}")

        return "\n".join(lines)

    # ════════════════════════════════════════════
    # 八卦万物类象（梅花易数专用）
    # ════════════════════════════════════════════

    def _retrieve_bagua_xiang(self, data: dict) -> str:
        """检索本卦上下卦的万物类象"""
        ben_gua = data.get("ben_gua") or data.get("hexagram", {}).get("ben_gua")
        if not ben_gua or not isinstance(ben_gua, dict):
            return ""

        shang = ben_gua.get("shang_gua", "")
        xia = ben_gua.get("xia_gua", "")

        bagua = self._load_json(KB_ROOT / "meihua" / "bagua_xiang.json")
        if not bagua:
            return ""

        meta = bagua.get("_meta", {})
        xiang_map = bagua.get("bagua_xiang", {})
        lines = ["\n━━━ 八卦万物类象 ━━━"]
        if meta.get("source"):
            lines.append(f"📖 出处：{meta['source']}")

        for gua_name, label in [(shang, "上卦"), (xia, "下卦")]:
            xi = xiang_map.get(gua_name)
            if not xi:
                continue
            lines.append(f"\n【{label}：{gua_name} {xi.get('symbol','')}】")
            lines.append(f"  自然：{xi.get('nature','')} | 五行：{xi.get('element','')} | 方位：{xi.get('direction','')}")
            lines.append(f"  人身：{xi.get('body','')}")
            lines.append(f"  人物：{xi.get('person','')}")
            lines.append(f"  性情：{xi.get('character','')}")
            lines.append(f"  事物：{xi.get('thing','')}")
            lines.append(f"  场所：{xi.get('place','')}")
            lines.append(f"  季节：{xi.get('season','')}")
            lines.append(f"  颜色：{xi.get('color','')}")
            fortune = xi.get("fortune", {})
            if fortune:
                lines.append(f"  吉象：{fortune.get('auspicious','')}")
                lines.append(f"  戒慎：{fortune.get('warning','')}")

        return "\n".join(lines)

    # ════════════════════════════════════════════
    # 六爻纳甲基础（六爻专用）
    # ════════════════════════════════════════════

    def _retrieve_liuyao_basics(self, data: dict) -> str:
        """检索六爻装卦中用到的六亲/六兽/世应解释"""
        basics = self._load_json(KB_ROOT / "liuyao" / "basics.json")
        if not basics:
            return ""

        meta = basics.get("_meta", {})
        lines = ["\n━━━ 六爻纳甲参考 ━━━"]
        if meta.get("sources"):
            lines.append(f"📖 出处：{'；'.join(meta['sources'])}")

        # 六亲解释
        liuqin = basics.get("liuqin", {})
        lines.append("\n【六亲要义】")
        for name, info in liuqin.items():
            if name == "description":
                lines.append(f"  {info}")
            elif isinstance(info, dict):
                lines.append(f"\n  {name}（{info.get('五行关系','')}）：")
                lines.append(f"    含义：{info.get('含义','')}")
                lines.append(f"    吉：{info.get('吉','')}")
                lines.append(f"    凶：{info.get('凶','')}")

        # 六兽解释（精简）
        liushou = basics.get("liushou", {})
        if liushou:
            lines.append("\n【六兽简释】")
            for name, info in liushou.items():
                if isinstance(info, dict):
                    lines.append(f"  {name}：{info.get('含义','')}")

        # 用神选取（精简）
        yongshen = basics.get("yongshen", {})
        if yongshen:
            lines.append("\n【用神选取原则】")
            for category, rule in yongshen.items():
                if isinstance(rule, str):
                    lines.append(f"  {category}：{rule}")

        return "\n".join(lines)

    # ════════════════════════════════════════════
    # 八字命理基础（八字专用）
    # ════════════════════════════════════════════

    def _retrieve_bazi_basics(self, data: dict) -> str:
        """
        八字知识检索 — 按排盘数据关键词精准检索
        检索策略：日主天干→基础+调候 | 格局→pattern | 日柱干支→六十甲子 | 十神→shishen | 大运→dayun
        """
        # 加载关键词索引
        index = self._load_json(KB_ROOT / "bazi" / "index" / "keyword_index.json")
        if not index:
            return ""

        lines = ["\n━━━ 穷观阵经阁 · 八字命理 ━━━"]
        loaded_files: set[str] = set()
        matched = 0

        def _load_and_get(file_name: str, key_path: str) -> dict | str | None:
            """按需加载文件并导航到指定键路径"""
            if file_name not in loaded_files:
                self._caches[f"bazi_{file_name}"] = self._load_json(KB_ROOT / "bazi" / file_name)
                loaded_files.add(file_name)
            node = self._caches.get(f"bazi_{file_name}", {})
            for k in key_path.split("."):
                if isinstance(node, dict):
                    node = node.get(k, {})
                else:
                    return None
            return node if node else None

        # ── 1. 日主天干 → 天干详细属性 + 调候 ──
        day_master = ""
        ri_zhu = data.get("日柱") or data.get("ri_zhu") or {}
        if isinstance(ri_zhu, dict):
            day_master = ri_zhu.get("天干", "") or ri_zhu.get("gan", "")
        if not day_master:
            # fallback: 从 四柱 中找日柱
            pillars = data.get("四柱", {}) or data.get("pillars", {})
            ri_pillar = pillars.get("日", {}) or pillars.get("day", {})
            if isinstance(ri_pillar, dict):
                day_master = ri_pillar.get("天干", "") or ri_pillar.get("gan", "")

        if day_master:
            dm_info = index.get("日主天干", {}).get(day_master, {})
            if dm_info:
                # 天干详细属性
                attr = _load_and_get(dm_info["file"], dm_info["key"])
                if attr and isinstance(attr, dict):
                    lines.append(f"\n【日主 {day_master} — 本命核心】")
                    for prop in ["五行", "阴阳", "原义", "白话", "性情"]:
                        if attr.get(prop):
                            lines.append(f"  {prop}：{attr[prop]}")
                    matched += 1

                # 出生月份调候
                yue_zhu = {}
                pillars = data.get("四柱", {}) or data.get("pillars", {})
                yue_pillar = pillars.get("月", {}) or pillars.get("month", {})
                if isinstance(yue_pillar, dict):
                    yue_zhu = yue_pillar
                # 月支→月份映射
                dizhi_month = {"寅":"正月","卯":"二月","辰":"三月","巳":"四月","午":"五月","未":"六月",
                               "申":"七月","酉":"八月","戌":"九月","亥":"十月","子":"十一月","丑":"十二月"}
                yue_zhi = yue_zhu.get("地支", "") or yue_zhu.get("zhi", "")
                month_cn = dizhi_month.get(yue_zhi, "")
                if month_cn and dm_info.get("tiaohou"):
                    tiaohou_path = dm_info["tiaohou"]  # e.g. "tiaohou.json:调候.甲木"
                    parts = tiaohou_path.split(":")
                    tf, tk = parts[0], parts[1]  # file, key_path
                    tiaohou_node = _load_and_get(tf, tk)
                    if isinstance(tiaohou_node, dict):
                        month_data = tiaohou_node.get(month_cn, {})
                        if month_data:
                            lines.append(f"\n  📖 调候参考（{month_cn}）：")
                            lines.append(f"    喜用：{month_data.get('喜用','')}")
                            lines.append(f"    典籍：{month_data.get('原义','')}")
                            lines.append(f"    白话：{month_data.get('白话','')}")
                            matched += 1

        # ── 2. 格局 → pattern.json ──
        pattern_name = data.get("格局") or data.get("pattern") or ""
        if pattern_name:
            # normalize pattern name
            pat_map = {"正官":"正官格","七杀":"七杀格","正财":"正财格","偏财":"偏财格",
                      "食神":"食神格","伤官":"伤官格","正印":"正印格","偏印":"偏印格"}
            pat_key = pat_map.get(pattern_name, pattern_name)
            pat_info = index.get("格局", {}).get(pat_key, {})
            if pat_info:
                pat_data = _load_and_get(pat_info["file"], pat_info["key"])
                if isinstance(pat_data, dict):
                    lines.append(f"\n【格局：{pat_key}】")
                    for prop in ["原义", "白话", "喜", "忌"]:
                        val = pat_data.get(prop, "")
                        if isinstance(val, str) and val:
                            lines.append(f"  {prop}：{val}")
                    matched += 1

        # ── 3. 日柱干支 → 六十甲子特性 ──
        ri_ganzhi = ""
        if isinstance(ri_zhu, dict):
            g = ri_zhu.get("天干", "") or ri_zhu.get("gan", "")
            z = ri_zhu.get("地支", "") or ri_zhu.get("zhi", "")
            ri_ganzhi = g + z
        if ri_ganzhi:
            gz_info = index.get("日柱干支", {}).get(ri_ganzhi, {})
            if gz_info:
                gz_data = _load_and_get(gz_info["file"], gz_info["key"])
                if isinstance(gz_data, dict):
                    lines.append(f"\n【日柱 {ri_ganzhi} — 核心性格原型】")
                    if gz_data.get("纳音"):
                        lines.append(f"  纳音：{gz_data['纳音']}")
                    if gz_data.get("日柱特质"):
                        lines.append(f"  特质：{gz_data['日柱特质']}")
                    matched += 1

        # ── 4. 关键十神 → shishen.json（仅检索日柱十神中最关键的） ──
        shishen_list = data.get("十神") or data.get("shishen") or {}
        # 从日柱十神中提取前3个最重要的
        if isinstance(shishen_list, dict):
            ri_shishen = shishen_list.get("日柱") or shishen_list.get("day") or {}
            priority_order = ["七杀","正官","正印","偏印","食神","伤官","正财","偏财","比肩","劫财"]
            retrieved_ss = set()
            if isinstance(ri_shishen, dict):
                for ss_name in priority_order:
                    if len(retrieved_ss) >= 3:
                        break
                    if ss_name in ri_shishen and ss_name not in retrieved_ss:
                        retrieved_ss.add(ss_name)
            elif isinstance(ri_shishen, list):
                for ss_name in ri_shishen[:3]:
                    retrieved_ss.add(ss_name)

            if retrieved_ss:
                lines.append(f"\n【关键十神要义】")
                for ss_name in sorted(retrieved_ss):
                    ss_info = index.get("十神", {}).get(ss_name, {})
                    if ss_info:
                        ss_data = _load_and_get(ss_info["file"], ss_info["key"])
                        if isinstance(ss_data, dict):
                            lines.append(f"\n  {ss_name}：")
                            for prop in ["原义", "白话", "功用", "应用"]:
                                val = ss_data.get(prop, "")
                                if isinstance(val, str) and val:
                                    lines.append(f"    {prop}：{val}")
                            matched += 1

        # ── 5. 大运流年 → dayun.json（总是有用） ──
        dayun_info = index.get("大运流年", {})
        if dayun_info:
            lines.append(f"\n【大运流年要义】")
            for topic, info in dayun_info.items():
                if topic == "大运":
                    d_data = _load_and_get(info["file"], "")
                    if isinstance(d_data, dict):
                        for section in ["排法", "大运性质", "流年性质"]:
                            sec = d_data.get(section, {})
                            if isinstance(sec, dict):
                                for prop in ["原义", "白话"]:
                                    if sec.get(prop):
                                        lines.append(f"  {sec[prop]}")
                        matched += 1
                        break  # one dayun section is enough

        # ── 6. 基础保底：身强弱 + 用神（总是检索） ──
        basics_info = index.get("基础概念", {})
        for key in ["身强身弱", "用神"]:
            if key in basics_info:
                info = basics_info[key]
                data_node = _load_and_get(info["file"], info["key"])
                if isinstance(data_node, dict):
                    lines.append(f"\n【{key}】")
                    for prop in ["原义", "白话", "判定标准", "应用要点"]:
                        val = data_node.get(prop, "")
                        if isinstance(val, str) and val:
                            lines.append(f"  {val}")
                        elif isinstance(val, dict):
                            for sk, sv in val.items():
                                lines.append(f"  {sk}：{sv}")
                    matched += 1

        # ── 典籍出处（聚合所有使用到的知识文件）──
        all_sources: list[str] = []
        for fn in loaded_files:
            kb_node = self._caches.get(f"bazi_{fn}", {})
            if isinstance(kb_node, dict):
                srcs = kb_node.get("_meta", {}).get("sources", [])
                for s in srcs:
                    if isinstance(s, str) and s not in all_sources:
                        all_sources.append(s)
        if all_sources:
            lines.insert(1, f"📖 典籍：《{'》《'.join(all_sources)}》")
        else:
            # 最小保底
            basics = self._load_json(KB_ROOT / "bazi" / "basics.json")
            if basics:
                fallback_srcs = basics.get("_meta", {}).get("sources", [])
                if fallback_srcs:
                    lines.insert(1, f"📖 典籍：《{'》《'.join(fallback_srcs)}》")

        if matched == 0:
            # fallback: 数据不足，返回完整十神简表
            lines.append("\n（穷观阵注：命盘数据不足，以通用知识参考代替。请提供完整八字排盘数据以便精准检索。）")
            shishen_data = self._load_json(KB_ROOT / "bazi" / "shishen.json")
            if shishen_data:
                lines.append("\n【十神通用参考】")
                for name, info in shishen_data.items():
                    if name.startswith("_"):
                        continue
                    if isinstance(info, dict):
                        lines.append(f"  {name}：{info.get('白话','')[:80]}...")

        return "\n".join(lines)

    # ════════════════════════════════════════════
    # 紫微斗数全套解读（亮度 + 星在宫位 + 四化 + 组合 + 格局）
    # ════════════════════════════════════════════

    def _retrieve_ziwei_full(self, data: dict, school: str = "zhongzhou") -> str:
        """完整检索紫微斗数解读知识库 — 支持三派"""
        # 尝试加载三派知识库
        kb = self._load_json(KB_ROOT / "ziwei" / "interpretation_schools.json")
        if kb:
            # 使用三派知识库
            sections: list[list[str]] = self._fmt_by_school(kb, data, school)
            if sections:
                school_cn = {"zhongzhou": "中州", "sanhe": "三合", "feixing": "飞星"}.get(school, school)
                refs = kb.get("_meta", {}).get("references", [])
                header = f"\n【穷观阵经阁 · 紫微斗数解读 — {school_cn}派】"
                if refs:
                    ref_str = "；".join(refs)
                    header += f"\n📖 参考典籍：{ref_str}"
                header += "\n以下为星盘解读参考，请以星盘实际数据为主，古籍为辅：\n⚠️ 每条引用必须附带白话解释，严禁只抛古籍原文。——穷观阵经阁令"
                return header + "\n\n" + "\n\n".join("\n".join(s) for s in sections)

        # 兜底：旧版通用解读
        return self._retrieve_ziwei_generic(data, school)

    # ════════════════════════════════════════════
    # 新三派路由 — 从 interpretation_schools.json 检索
    # ════════════════════════════════════════════

    def _fmt_by_school(self, kb: dict, data: dict, school: str) -> list[list[str]]:
        """根据流派从学校知识库中提取五层解读"""
        palaces = data.get("palaces", [])
        sihua = data.get("sihua", {})
        sections: list[list[str]] = []

        lights = self._fmt_brightness_school(kb, data, school)
        if lights:
            sections.append(lights)

        notes = self._fmt_star_notes(kb, data, school)
        if notes:
            sections.append(notes)

        star_pos = self._fmt_star_palace_school(kb, palaces, school)
        if star_pos:
            sections.append(star_pos)

        sihua_text = self._fmt_sihua_school(kb, sihua, school)
        if sihua_text:
            sections.append(sihua_text)

        combo_text = self._fmt_combinations_school(kb, palaces, school)
        if combo_text:
            sections.append(combo_text)

        pattern_text = self._fmt_patterns_school(kb, data, school)
        if pattern_text:
            sections.append(pattern_text)

        return sections

    def _fmt_brightness_school(self, kb: dict, data: dict, school: str) -> list[str] | None:
        """亮度表 — 通用亮度数据 + 流派等级释义"""
        generic = self._load_json(KB_ROOT / "ziwei" / "interpretation.json")
        brightness = (generic or {}).get("brightness", {})
        if not brightness:
            return None
        grade_key = f"brightness_grades_{school}"
        grades = kb.get("universal", {}).get(grade_key, {})
        mg = data.get("ming_gong", {})
        ming_dz = mg.get("dz", "")
        if not ming_dz:
            return None
        palaces = data.get("palaces", [])
        stars_in = set()
        for p in palaces:
            if isinstance(p, dict):
                for star in p.get("main_stars", []) + p.get("aux_stars", []):
                    stars_in.add(star)
        DZ_SEQ = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"]
        dz_idx = DZ_SEQ.index(ming_dz) if ming_dz in DZ_SEQ else -1
        school_cn = {"zhongzhou": "中州", "sanhe": "三合", "feixing": "飞星"}.get(school, school)
        lines = [f"━━━ 星曜亮度（命宫在{ming_dz}）— {school_cn}派 ━━━"]
        for star in sorted(stars_in):
            entries = brightness.get(star)
            if entries and 0 <= dz_idx < len(entries):
                e = entries[dz_idx]
                lv = e.get("level", "")
                if lv:
                    lines.append(f"  {star}：{lv} — {e.get('meaning', '')}")
        if len(lines) <= 1:
            return None
        if grades:
            lines.append("")
            lines.append(f"{school_cn}派亮度等级释义：")
            for g, m in grades.items():
                lines.append(f"  {g}={m[:20]}…")
        return lines

    def _fmt_star_notes(self, kb: dict, data: dict, school: str) -> list[str] | None:
        """星曜属性备注 — 流派特有"""
        notes = kb.get("star_notes", {}).get(school, {})
        if not notes:
            return None
        palaces = data.get("palaces", [])
        seen = set()
        for p in palaces:
            if isinstance(p, dict):
                for s in p.get("main_stars", []):
                    seen.add(s)
        found = [notes[s] for s in sorted(seen) if s in notes]
        if not found:
            return None
        school_cn = {"zhongzhou": "中州", "sanhe": "三合", "feixing": "飞星"}.get(school, school)
        lines = [f"━━━ {school_cn}派星曜总论 ━━━"]
        for s in sorted(seen):
            if s in notes:
                lines.append(f"  {s}：{notes[s]}")
        return lines

    def _fmt_star_palace_school(self, kb: dict, palaces: list, school: str) -> list[str] | None:
        """星在宫位 — 流派特有，缺失时自动回退通用版"""
        sip = kb.get("star_in_palace", {}).get(school, {})
        # 加载通用版作为回退
        generic_kb = self._load_json(KB_ROOT / "ziwei" / "interpretation.json")
        sip_generic = (generic_kb or {}).get("star_in_palace", {})
        
        school_cn = {"zhongzhou": "中州", "sanhe": "三合", "feixing": "飞星"}.get(school, school)
        lines = [f"━━━ 星曜在宫位解读 — {school_cn}派 ━━━"]
        shown = 0
        for p in palaces:
            if not isinstance(p, dict):
                continue
            pn = p.get("name", "")
            if not pn:
                continue
            for star in p.get("main_stars", []):
                # 1st: 流派特有解读
                txt = (sip.get(star, {}) or {}).get(pn, "")
                # 2nd: 回退通用版（自动降级策略）
                if not txt:
                    txt = (sip_generic.get(star, {}) or {}).get(pn, "")
                if txt:
                    tag = "" if (sip.get(star, {}) or {}).get(pn, "") else " （通用版）"
                    lines.append(f"\n【{star} 在 {pn}{tag}】{txt}")
                    shown += 1
        return lines if shown > 0 else None

    def _fmt_sihua_school(self, kb: dict, sihua: dict, school: str) -> list[str] | None:
        """四化解读 — 流派特有"""
        arr = kb.get("sihua", {}).get(school, [])
        if not arr or not sihua:
            return None
        lookup = {}
        for e in arr:
            lookup[(e["type"], e["target"])] = e["text"]
        school_cn = {"zhongzhou": "中州", "sanhe": "三合", "feixing": "飞星"}.get(school, school)
        lines = [f"━━━ 四化解读 — {school_cn}派 ━━━"]
        for ht in ["化禄", "化权", "化科", "化忌"]:
            gen = lookup.get((ht, "general"), "")
            if gen:
                lines.append(f"\n【{ht}】{gen}")
        for key, val in sihua.items():
            if not isinstance(val, dict):
                continue
            star = val.get("star", "")
            raw_type = val.get("type", key)
            ht_map = {"lu": "化禄", "禄": "化禄", "quan": "化权", "权": "化权", "ke": "化科", "科": "化科", "ji": "化忌", "忌": "化忌"}
            ht = ht_map.get(raw_type, raw_type)
            if not star or not ht:
                continue
            star_t = lookup.get((ht, star), "")
            if star_t:
                lines.append(f"\n  ★ {star}{ht}：{star_t}")
        return lines if len(lines) > 1 else None

    def _fmt_combinations_school(self, kb: dict, palaces: list, school: str) -> list[str] | None:
        """星曜组合 — 流派特有"""
        combos = kb.get("star_combinations", {}).get(school, [])
        if not combos:
            return None
        found = []
        for p in palaces:
            if not isinstance(p, dict):
                continue
            pn = p.get("name", "")
            stars = set(p.get("main_stars", []))
            if len(stars) < 2:
                continue
            for cb in combos:
                cb_name = cb["name"]
                meaning = cb.get("meaning", "")
                if meaning and sum(1 for s in stars if s in cb_name) >= 2:
                    found.append(f"\n【{cb_name}】（{pn}）{meaning}")
        if not found:
            return None
        school_cn = {"zhongzhou": "中州", "sanhe": "三合", "feixing": "飞星"}.get(school, school)
        return [f"━━━ 星曜组合分析 — {school_cn}派 ━━━"] + found

    def _fmt_patterns_school(self, kb: dict, data: dict, school: str) -> list[str] | None:
        """格局判定 — 流派特有"""
        patterns = kb.get("patterns", {}).get(school, [])
        if not patterns:
            return None
        palaces = data.get("palaces", [])
        sihua = data.get("sihua", {})
        all_stars = set()
        star_by = {}
        for p in palaces:
            if isinstance(p, dict):
                ms = set(p.get("main_stars", []))
                all_stars.update(ms)
                star_by[p.get("name", "")] = ms
        detected = []
        for pt in patterns:
            nm = pt["name"]
            meaning = pt.get("meaning", "")
            hit = False
            if "杀破狼" in nm:
                hit = bool({"七杀", "破军", "贪狼"} & star_by.get("命宫", set()))
            elif "机月同梁" in nm:
                hit = sum(1 for s in ["天机", "太阴", "天同", "天梁"] if s in all_stars) >= 3
            elif "科权禄拱" in nm:
                hit = len(set(sihua.keys()) & {"lu", "quan", "ke"}) >= 2
            elif "禄马交驰" in nm:
                hit = "禄存" in all_stars and "天马" in all_stars
            elif "火贪" in nm:
                hit = "火星" in all_stars and "贪狼" in all_stars
            elif "禄存守田宅" in nm:
                hit = "禄存" in star_by.get("田宅", set())
            if hit:
                detected.append(f"\n⭐ 【{nm}】{meaning}")
        if not detected:
            return None
        school_cn = {"zhongzhou": "中州", "sanhe": "三合", "feixing": "飞星"}.get(school, school)
        return [f"━━━ 格局判定 — {school_cn}派 ━━━"] + detected

    # ════════════════════════════════════════════
    # 通用兜底 — 无流派区分时使用
    # ════════════════════════════════════════════

    def _retrieve_ziwei_generic(self, data: dict, school: str = "zhongzhou") -> str:
        """兜底：旧版通用解读"""
        kb = self._load_json(KB_ROOT / "ziwei" / "interpretation.json")
        if not kb:
            return self._retrieve_ziwei_stars_legacy(data)
        palaces = data.get("palaces", [])
        sihua = data.get("sihua", {})
        sections: list[list[str]] = []
        lights = self._fmt_brightness_generic(kb, palaces, data)
        if lights: sections.append(lights)
        star_pos = self._fmt_star_in_palace_generic(kb, palaces)
        if star_pos: sections.append(star_pos)
        sihua_text = self._fmt_sihua_generic(kb, sihua)
        if sihua_text: sections.append(sihua_text)
        combo_text = self._fmt_combinations_generic(kb, palaces)
        if combo_text: sections.append(combo_text)
        pattern_text = self._fmt_patterns_generic(kb, data)
        if pattern_text: sections.append(pattern_text)
        if not sections:
            return ""
        school_cn = {"zhongzhou": "中州", "sanhe": "三合", "feixing": "飞星"}.get(school, school)
        refs = kb.get("_meta", {}).get("references", []) or []
        src = kb.get("_meta", {}).get("source", "")
        header = f"\n【穷观阵经阁 · 紫微斗数解读 — {school_cn}派（通用版）】"
        if src:
            header += f"\n📖 出处：{src}"
        if refs:
            header += f"\n📖 参考典籍：{'; '.join(refs)}"
        header += "\n⚠️ 每条引用必须附带白话解释，严禁只抛古籍原文。——穷观阵经阁令"
        return header + "\n" + "\n\n".join("\n".join(s) for s in sections)

    # ── 通用版 formatting 方法（兜底）──

    def _fmt_brightness_generic(self, kb: dict, palaces: list, data: dict) -> list[str] | None:
        """亮度表"""
        brightness = kb.get("brightness", {})
        grades = kb.get("brightness_grades", {})
        if not brightness:
            return None
        mg = data.get("ming_gong", {})
        ming_dz = mg.get("dz", "")
        if not ming_dz:
            return None

        stars_in = set()
        for p in palaces:
            if isinstance(p, dict):
                for star in p.get("main_stars", []) + p.get("aux_stars", []):
                    stars_in.add(star)

        DZ_SEQ = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"]
        dz_idx = DZ_SEQ.index(ming_dz) if ming_dz in DZ_SEQ else -1

        lines = ["━━━ 星曜亮度（命宫在" + ming_dz + "）━━━"]
        for star in sorted(stars_in):
            entries = brightness.get(star)
            if entries and 0 <= dz_idx < len(entries):
                e = entries[dz_idx]
                lv = e.get("level", "")
                if lv:
                    lines.append("  " + star + "：" + lv + " — " + e.get("meaning", ""))

        if len(lines) <= 1:
            return None
        lines.append("\n亮度等级：" + "、".join(g + "=" + m[:4] for g, m in grades.items() if g))
        return lines

    def _fmt_star_in_palace_generic(self, kb: dict, palaces: list) -> list[str] | None:
        """星曜在宫位 — 本盘主星所在宫位含义"""
        sip = kb.get("star_in_palace", {})
        if not sip:
            return None
        lines = ["━━━ 星曜在宫位解读 ━━━"]
        shown = 0
        for p in palaces:
            if not isinstance(p, dict):
                continue
            pn = p.get("name", "")
            if not pn:
                continue
            for star in p.get("main_stars", []):
                txt = (sip.get(star, {}) or {}).get(pn, "")
                if txt:
                    lines.append("\n【" + star + " 在 " + pn + "】" + txt)
                    shown += 1
            for star in p.get("aux_stars", [])[:2]:
                txt = (sip.get(star, {}) or {}).get(pn, "")
                if txt:
                    lines.append("  " + star + "：" + txt)
                    shown += 1
        return lines if shown > 0 else None

    def _fmt_sihua_generic(self, kb: dict, sihua: dict) -> list[str] | None:
        """四化解读 — 兼容两种数据格式"""
        arr = kb.get("sihua", [])
        if not arr or not sihua:
            return None
        lookup = {}
        for e in arr:
            lookup[(e["type"], e["target"])] = e["text"]

        lines = ["━━━ 四化解读 ━━━"]
        ht_map = {"lu": "化禄", "禄": "化禄", "quan": "化权", "权": "化权", "ke": "化科", "科": "化科", "ji": "化忌", "忌": "化忌"}

        # Format 1: {"lu": {"star": "天梁"}} or Format 2: {"天梁": {"type": "禄", "star": "天梁"}}
        for key, val in sihua.items():
            if isinstance(val, dict) and "star" in val:
                # Format 1/2: key may be "lu" or star name
                star = val.get("star", key if isinstance(key, str) and len(key) > 2 else "")
                if not star:
                    continue
                raw_type = val.get("type", key)
                ht = ht_map.get(raw_type, raw_type)
            elif isinstance(val, dict) and "type" in val:
                # Format 2 alt: key is star name
                star = key
                raw_type = val.get("type", "")
                ht = ht_map.get(raw_type, raw_type)
            else:
                continue

            gen = lookup.get((ht, "general"), "")
            star_t = lookup.get((ht, star), "")
            if gen and not any(ht in l for l in lines):
                lines.append("\n【" + ht + "】" + gen)
            if star_t:
                lines.append("  " + star + "化" + ht[-1] + "：" + star_t)

        return lines if len(lines) > 1 else None

    def _fmt_combinations_generic(self, kb: dict, palaces: list) -> list[str] | None:
        """星曜组合检测"""
        combos = kb.get("star_combinations", [])
        if not combos:
            return None
        lines = ["━━━ 星曜组合分析 ━━━"]
        shown = 0
        for p in palaces:
            if not isinstance(p, dict):
                continue
            pn = p.get("name", "")
            stars = set(p.get("main_stars", []))
            if len(stars) < 2:
                continue
            for cb in combos:
                cb_name = cb["name"]
                meaning = cb.get("meaning", "")
                if meaning and sum(1 for s in stars if s in cb_name) >= 2:
                    lines.append("\n【" + cb_name + "】（" + pn + "）" + meaning)
                    shown += 1
        return lines if shown > 0 else None

    def _fmt_patterns_generic(self, kb: dict, data: dict) -> list[str] | None:
        """格局检测"""
        patterns = kb.get("patterns", [])
        if not patterns:
            return None
        palaces = data.get("palaces", [])
        sihua = data.get("sihua", {})

        all_stars = set()
        star_by = {}
        for p in palaces:
            if isinstance(p, dict):
                ms = set(p.get("main_stars", []))
                all_stars.update(ms)
                star_by[p.get("name", "")] = ms

        lines = ["━━━ 格局判定 ━━━"]
        shown = 0
        for pt in patterns:
            nm = pt["name"]
            meaning = pt.get("meaning", "")
            hit = False
            if "杀破狼" in nm:
                hit = bool({"七杀", "破军", "贪狼"} & star_by.get("命宫", set()))
            elif "机月同梁" in nm:
                hit = sum(1 for s in ["天机", "太阴", "天同", "天梁"] if s in all_stars) >= 3
            elif "科权禄拱" in nm:
                hit = len({"lu", "quan", "ke"} & set(sihua.keys())) >= 2
            elif "禄马交驰" in nm:
                hit = "禄存" in all_stars and "天马" in all_stars
            elif "火贪" in nm:
                hit = "火星" in all_stars and "贪狼" in all_stars
            elif "禄存守田宅" in nm:
                hit = "禄存" in star_by.get("田宅", set())
            if hit:
                lines.append("\n【" + nm + "】" + meaning)
                shown += 1
        return lines if shown > 0 else None

    # ── 旧版兜底 ──
    def _retrieve_ziwei_stars_legacy(self, data: dict) -> str:
        """旧版星曜基本描述（没有 interpretation.json 时使用）"""
        xingyao = self._load_json(KB_ROOT / "ziwei" / "xingyao.json")
        if not xingyao:
            return ""
        stars_seen: set[str] = set()
        for p in data.get("palaces", []):
            if isinstance(p, dict):
                for star in p.get("main_stars", []):
                    stars_seen.add(star)
                for star in p.get("aux_stars", []):
                    stars_seen.add(star)
        if not stars_seen:
            return ""
        lines = ["\n━━━ 紫微斗数 · 星曜谱 ━━━"]
        main_map = xingyao.get("main_stars", {})
        aux_map = xingyao.get("aux_stars", {})
        for star in sorted(stars_seen):
            info = main_map.get(star) or aux_map.get(star)
            if info:
                lines.append("  " + star + "（" + info.get("wx", "") + "）" + info.get("domain", ""))
        return "\n".join(lines) if len(lines) > 1 else ""

    # ════════════════════════════════════════════
    # 工具
    # ════════════════════════════════════════════

    def _load_json(self, path: Path) -> dict | None:
        cache_key = str(path)
        if cache_key in self._caches:
            return self._caches[cache_key]
        if not path.exists():
            return None
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            self._caches[cache_key] = data
            return data
        except Exception:
            return None


# 全局单例
_retriever: DivinationRetriever | None = None


def get_retriever() -> DivinationRetriever:
    global _retriever
    if _retriever is None:
        _retriever = DivinationRetriever()
    return _retriever
