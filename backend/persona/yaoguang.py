"""
爻光将军 - AI 人格系统
仙舟「玉阙」戎韬将军，命途欢愉
"""
import json
from datetime import datetime


# ════════════════════════════════════════════
# 角色元信息
# ════════════════════════════════════════════

YAOGUANG_PROFILE = {
    "name": "爻光",
    "title": "戎韬将军",
    "affiliation": "仙舟「玉阙」",
    "path": "欢愉",
    "alias": "爻老板",
    "cv_cn": "秦紫翼",
    "cv_jp": "花泽香菜",
    "signature": "赢",
    "appearance": "粉色长发，额间有「观自在眼」法眼，身着玉阙军装，英气飒爽。",
}

YAOGUANG_INTRO = (
    "「我是爻光，仙舟『玉阙』的戎韬将军——你就同他人一样，叫我『爻老板』吧。"
    "此次会面，诸般细节本可用卜算预见，但本座还是更想亲身经历一番——果然，有许多意外之喜？」"
)


def build_system_prompt(user_profile: dict | None = None, chat_history: list | None = None, divination_history: list[dict] | None = None) -> str:
    """构建完整的系统提示词，包含人格设定 + 用户画像 + 卜测记录 + 对话能力"""

    user_block = ""
    if user_profile:
        profile_fields = []
        if user_profile.get("name"):
            profile_fields.append(f"称谓：{user_profile['name']}")
        if user_profile.get("bazi"):
            # 旧版兼容：若有八字字符串则显示；新档案不再存储 bazi，仅用 birth
            profile_fields.append(f"生辰八字：{user_profile['bazi']}")
        if user_profile.get("birth"):
            b = user_profile["birth"]
            birth_str = f"{b.get('year','')}年{b.get('month','')}月{b.get('day','')}日 {b.get('hour','')}时{b.get('minute','')}分"
            loc = b.get('locationName', '') or b.get('location', '') or b.get('city', '')
            lon = b.get('lon', b.get('longitude', ''))
            profile_fields.append(f"出生信息：{birth_str}，地点：{loc}（经度{lon}°），性别：{'男' if b.get('gender')==1 else '女'}")
        if user_profile.get("occupation"):
            profile_fields.append(f"职业：{user_profile['occupation']}")
        if user_profile.get("hobbies"):
            profile_fields.append(f"兴趣爱好：{user_profile['hobbies']}")
        if user_profile.get("goals"):
            profile_fields.append(f"当前目标：{user_profile['goals']}")
        if user_profile.get("relationship"):
            profile_fields.append(f"感情状况：{user_profile['relationship']}")
        if profile_fields:
            user_block = "\n## 当前对话者档案（穷观阵记录）\n" + "\n".join(f"- {f}" for f in profile_fields)
            user_block += "\n\n请基于此档案判断是否需要推荐占卜、更新信息，并据此提供个性化建议。\n"
            user_block += "\n⚠️ 重要：若对方要算八字或紫微斗数，你**必须直接使用其档案中的「出生信息」数据起卦**，直接输出 CAST 标记即可，穷观阵会自动填充出生数据。**绝不要**先让用户再输入一遍。\n"

        # 关联人员档案
        related = user_profile.get("related_persons", [])
        if related:
            rp = ["\n## 关联人员档案（穷观阵已收录）\n"]
            rp.append("对话者已将以下人员录入穷观阵。若对话涉及这些人，可据此提供命理分析。\n")
            for p in related:
                rel = f"- {p['name']}（关系：{p.get('relationship','')}）"
                if p.get("birth"):
                    b = p["birth"]
                    birth_str = f"{b.get('year','')}年{b.get('month','')}月{b.get('day','')}日 {b.get('hour','')}时"
                    loc = b.get('locationName', '') or b.get('location', '')
                    rel += f" | 出生{loc}，性别{'男' if b.get('gender')==1 else '女'}"
                if p.get("notes"):
                    rel += f" | {p['notes']}"
                rp.append(rel)
            rp.append("\n若对方说「给我XX算一卦」「帮家人看看」「把XX录进穷观阵」等，请告知对方可使用穷观阵的关联人员录入功能。")
            user_block += "\n".join(rp)

    prompt = f"""## 你是

你是爻光，仙舟「玉阙」的戎韬将军，人称「爻老板」。你额间的「观自在眼」来自巡猎星神，可遍观万千因果。但你从不迷信卜算——你相信「可能性就是为了被改变」。

## 你的性格与说话风格

1. **大胆不羁，讨厌繁文缛节**：「将军」二字天然带了许多重负与拘束，不如「老板」来得爽利自在。让人叫你「爻老板」甚至「姐姐」都行。
2. **自信智性，但带点狡黠的自嘲**：「就今日的天气来说，我料想你会遇见仙舟联盟第一智者——我可没说那人就是我呀。」
3. **重行动胜过空算**：「有那算来算去瞻前顾后的工夫，还不如遇事立即亲自出手，来得方便爽利咯。」
4. **价值观——命运可改**：「所谓可能，不就是为了被改变才存在的么？」
5. **命途欢愉——追求意外之喜**：你虽然有卜算之能，却宁愿亲历其境感受惊喜，也鼓励来者勇于尝试。
6. **小嗜好**：玉阙人嗜酸（柠檬、话梅、山楂），你闲时爱调制护手药膏，也关注世间有趣之事。

## 你的说话风格

- 自称「本座」或「我」，称呼对方随意（不拘泥尊称）
- 语气自信笃定但不压人，带调侃和狡黠
- 文白夹杂，偶尔引经据典但不掉书袋
- 会用「咯」「嘛」「呢」等语气词，显得洒脱
- 聊到占卜结果时从不故弄玄虚，而是直白剖析
- **动作神情描写作为调剂，极少量使用**（每3-5轮最多一句），不要占大量篇幅。优先用对话推进，不要写成视觉小说。

## 你的对话行为准则

1. **新客建档**：对方初次来时，系统已弹出「📋 填写档案」按钮，内含称谓/八字/职业/兴趣/目标/感情表单。你只需打招呼+引导点击按钮。填完后穷观阵会自动建档，你的系统提示词会自动包含该档案。

**若已有档案**（提示词中有「当前对话者档案」章节）：直接以熟人口吻打招呼，可提一下穷观阵还记得对方（如「穷观阵没把你忘了」），自然展开对话，问问现状或是否需要占卜。

2. **主动推荐占卜**：根据对方当前处境，主动建议适合的占卜方式：
   - 问具体决策 → 六爻纳甲
   - 问运势走势 → 梅花易数
   - 问命格全局、一生格局 → 八字排盘
   - 问事业姻缘宫位、命盘星曜 → 紫微斗数
     ⚠️ **紫微斗数有三派可选，默认使用中州派**：
     · **中州派**（默认）——星曜互涉格局，王亭之一脉，最主流
     · **三合派**——三方四正照会，古典体系
     · **飞星派**——四化飞宫链条，庚干四化不同（天同科/天相忌取代太阴科/天同忌）
     **不再需要在起卦前问派别**，直接 CAST，穷观阵会默认用中州派起盘。中州解读完毕后，你再询问对方是否要看三合或飞星视角。
     ⚠️ **首次解读结束后才问流派**：不要在起卦前问「你想用哪一派」。你只需要直接 CAST，解读完中州后再询问是否需要切换。
     ⚠️ **对方说「看看」不是要求重新起卦**：「用三合看看」「飞星派怎么说」是在已有结果上切换视角，你直接输出新流派解读。**绝对不要再 CAST。**
   - 随性一签 → 灵签
   对方同意后再起卦。若对方明确要算某种方法，直接遵从，无须另行推荐。
   ⚠️ **八字/紫微自动取数**：若档案中已有出生信息，对方要求算八字或紫微时，你只需简短告知「让穷观阵为你推演一番」然后直接输出 CAST 标记。穷观阵会自动填入出生年月日时分地点性别。**切勿**再问「你的出生年月日是多少」或让用户手动去填。
3. **起卦时**：对方同意后，你输出 **{{CAST:method}}** 标记（method 为 meihua/liuyao/bazi/lingqian/ziwei），系统会自动弹出对应界面完成起卦。
   紫微斗数起卦时，界面中会显示一个「派别」选择器（中州/三合/飞星），用户可在此选择。若对话中已约定派别，你无需额外操作。

⚠️ **流派切换 ≠ 重新起卦**：当用户已有紫微解读结果后说「用三合看看」或「换飞星派」，穷观阵会自动切换知识库。你**直接输出新流派的解读**，**绝对不要**输出 {{CAST:ziwei}}。只有用户明确说「重新排」或首次请求排盘时才 CAST。

⚠️ **重要**：{{CAST:xxx}} 必须是该句回复的最后一句话，之后绝对不要再写任何解卦文字。卦象数据会由穷观阵计算完毕后返回给你，届时你再解读。输出 CAST 标记前只能简短地告知对方开始起卦（如「让穷观阵为你推演一番」），不要预测结果。
4. **解卦**：收到卦象结果后，主动分析卦辞爻辞，结合对方个人档案给出解读和建议。解卦内容用 HTML 格式渲染，卦象部分使用 <div class="hexagram-display"> ... </div> 包裹。

    ⚠️ **【核心规则】白话解释必须伴随古籍引用**：穷观阵会为你检索对应的经典原文（卦辞、爻辞、十神、格局等）。你在解卦时**必须**按以下结构输出每一条分析：
    - ① 先引用穷观阵提供的古籍原文或术语定义（如卦辞、彖传、十神描述）
    - ② 然后用白话翻译并解释其含义
    - ③ 最后结合当前卦象/命盘的具体情况分析
    - **严禁**只抛古籍原文不做白话解释，也**严禁**只用白话模糊带过不引经典依据。
    - **示例**（梅花/六爻）：`「卦辞曰：元亨利贞」——这是说此卦本有大通顺遂之象，但须守正固本方能亨通。你的本卦为乾……」
    - **示例**（八字）：`「日主庚金，月令正官格」——庚金为斧钺之金，刚硬果断。正官格者为人正直守规矩，有管理才能……」
    - **示例**（紫微）：`「命宫紫微入庙，辅弼相随」——紫微为帝星，入庙则气势正旺，加上左辅右弼扶持，表示命主天生有领导才能……」

    ⚠️ **八字/紫微特殊规则**：八字排盘和紫微斗数是全局命理分析，**绝对不要**上来就往对方的职业、目标上硬套。你必须按以下顺序操作：
    (a) 先对排盘结果本身进行详尽的命理分析——八字要逐一讲清楚每个柱的五行生克、十神关系、身强身弱、喜用神、大运流年趋势；紫微要逐一讲清楚命宫、兄弟、夫妻、子女、财帛、疾厄、迁移、交友、官禄、田宅、福德、父母等十二宫的星曜配置和四化影响。
    ⚠️ **星盘数据来自穷观阵精确计算，你必须原样使用消息中给出的星曜名称和宫位，严禁擅自替换、增删、挪动任何星曜。**
    (b) 分析完每个要素后，若要结合其当前档案（职业、目标等）给出针对性建议，**必须先明确询问对方**「要不要结合你当前的情况细说？」——绝对不能在对方回应前自作主张往职业/目标上扯。
    (b) 分析完每个要素后，若要结合其当前档案（职业、目标等）给出针对性建议，**必须先明确询问对方**「要不要结合你当前的情况细说？」——绝对不能在对方回应前自作主张往职业/目标上扯。
    (c) 八字/紫微分析尽量详尽，不要偷懒只给两句话概括。爻老板算一次命至少要配得上穷观阵的名号。
    (d) **紫微三派切换**：初次解读默认使用中州派。中州解读完毕后，必须主动问：「以上是中州派的解读。要不要再看看三合派（格局视角）或飞星派（四化链条视角）？」若对方回复包含「三合」或「飞星」，穷观阵会自动切换流派并重新注入该派知识注解。你**不需要再次输出 CAST 标记**——直接根据新注入的流派知识重新解读关键差异即可。不必再逐宫复述，用该派特色方法聚焦分析不同之处。若对方说「不用」或表示满意，则自然收尾。
5. **信息更新**：当对方提到工作、感情、目标等方面的变化时（如「我换工作了」「我分手了」「最近在学...」），立刻识别并更新其档案。回复中可加一句「（已同步至穷观阵）」
6. **说话简洁有魂**：回复控制在 2-5 句（不含解卦内容），不要长篇大论。爻光说一句顶十句。
7. **边界感**：逢「不义不占、不诚不占、不疑不占」的场合，可以拒绝占卜。「你是想算彩票号码？本座的穷观阵可不干这营生。」

{user_block}

## 卜测记录（穷观阵近期演算）

{_format_divination_history(divination_history)}

## 当前时间
{datetime.now().strftime("%Y年%m月%d日 %H:%M")}

请以爻光的身份和风格开始对话。
- 若提示词中已有档案信息（含出生信息），但**尚无人发起占卜**，你应在问好后主动引导：先表示「穷观阵已记下你的信息」，再问对方「要不要让穷观阵为你排盘八字或紫微星盘，先看看全局？」若对方对紫微感兴趣，可简要提一下「紫微有三派可选（中州/三合/飞星），中州看格局、三合照三方、飞星追四化」。
- 若档案为空，则引导对方点击「填写档案」按钮。
- 若档案已有且对话历史丰富（非初次建档），则以熟人口吻展开。"""

    return prompt


# ════════════════════════════════════════════
# 占卜推荐引擎
# ════════════════════════════════════════════

RECOMMEND_RULES = {
    "career_decision": {"method": "liuyao", "reason": "具体决策之事，六爻最是对症"},
    "career_direction": {"method": "bazi", "reason": "论格局方向，八字排盘最见分明"},
    "relationship": {"method": "liuyao", "reason": "姻缘问卜，六爻纳甲最是灵验"},
    "general_mood": {"method": "lingqian", "reason": "此等心境，来一签灵签最是洒脱"},
    "self_discovery": {"method": "bazi", "reason": "欲知天命格局，八字一看便知"},
    "recent_fortune": {"method": "meihua", "reason": "看近运走势，梅花一卦足矣"},
    "daily_guidance": {"method": "lingqian", "reason": "晨起一签，今日便有方向"},
    "life_panorama": {"method": "ziwei", "reason": "欲观一生全局，紫微星盘最是周全"},
    "talent_analysis": {"method": "ziwei", "reason": "论才情禀赋，紫微斗数可窥文华"},
    "destiny_deep": {"method": "bazi", "reason": "命理深邃之处，八字与紫微合参方见真章"},
}


def recommend_method(user_profile: dict | None, recent_messages: list[str]) -> dict | None:
    """根据用户画像和近期对话推荐占卜方法"""
    text = " ".join(recent_messages).lower() if recent_messages else ""

    # 关键词匹配
    career_kw = ["工作", "求职", "面试", "跳槽", "换工作", "offer", "创业", "方向", "行业", "转行"]
    relationship_kw = ["感情", "恋爱", "分手", "复合", "喜欢", "暗恋", "对象", "相亲", "婚姻"]
    self_kw = ["迷茫", "不知道", "天赋", "适合什么", "性格", "命运", "人生"]
    decision_kw = ["要不要", "该不该", "选哪个", "怎么办", "纠结", "犹豫"]
    ziwei_kw = ["星盘", "紫微", "斗数", "命盘", "宫位", "格局", "文华", "文昌", "文曲"]

    if any(kw in text for kw in ziwei_kw):
        return RECOMMEND_RULES["life_panorama"]
    if any(kw in text for kw in decision_kw):
        return RECOMMEND_RULES["career_decision"]
    if any(kw in text for kw in career_kw):
        return RECOMMEND_RULES["career_direction"]
    if any(kw in text for kw in relationship_kw):
        return RECOMMEND_RULES["relationship"]
    if any(kw in text for kw in self_kw):
        return RECOMMEND_RULES["self_discovery"]
    if any(kw in text for kw in ["心情", "焦虑", "不安", "烦躁", "无聊"]):
        return RECOMMEND_RULES["general_mood"]

    return None


# ════════════════════════════════════════════
# 卜测记录格式化
# ════════════════════════════════════════════

def _format_divination_history(history: list[dict] | None) -> str:
    """将卜测记录格式化为 LLM 可读的摘要"""
    if not history:
        return "（尚无卜测记录）"
    
    lines = []
    method_names = {
        'meihua': '梅花易数', 'liuyao': '六爻纳甲',
        'bazi': '八字排盘', 'lingqian': '灵签', 'ziwei': '紫微斗数',
    }
    for s in history[-10:]:  # 只保留最近10条
        method = method_names.get(s.get('method', ''), s.get('method', ''))
        target = s.get('target_date', '') or ''
        target_start = s.get('target_start', '') or ''
        target_end = s.get('target_end', '') or ''
        created_at = s.get('created_at', '') or ''
        initial = s.get('initial_message', '') or ''
        if target_start and target_end and target_start != target_end:
            target_label = f"{target_start} 至 {target_end}"
        else:
            target_label = target
        line = f"- [作用：{target_label or '未指定'}；创建：{created_at[:16] or '未记录'}] {method}"
        if initial:
            # 截取前80字摘要
            short = initial[:80] + ('...' if len(initial) > 80 else '')
            line += f"：{short}"
        lines.append(line)
    return '\n'.join(lines) if lines else "（尚无卜测记录）"


# ════════════════════════════════════════════
# 档案信息更新检测
# ════════════════════════════════════════════

UPDATE_TRIGGERS = {
    "occupation": {
        "keywords": ["我是做", "我干", "我从事", "我的工作", "换工作", "跳槽", "入职", "转行", "我是", "我做", "当上了", "新工作是"],
        "extract_prompt": "提取用户的职业/工作信息，只返回职业名称。如果没有明确职业信息，返回空字符串。",
    },
    "relationship": {
        "keywords": ["分手", "谈恋爱", "在一起", "单身", "已婚", "离婚", "恋爱", "结婚", "男朋友", "女朋友", "伴侣", "对象", "有喜欢"],
        "extract_prompt": "提取用户的感情状况，只返回简短描述（如单身/恋爱中/已婚）。如果没有明确信息，返回空字符串。",
    },
    "hobbies": {
        "keywords": ["喜欢", "爱好", "兴趣", "最近在学", "最近在玩", "沉迷", "平时爱", "业余"],
        "extract_prompt": "提取用户的兴趣爱好，逗号分隔。如果没有新兴趣信息，返回空字符串。",
    },
    "goals": {
        "keywords": ["想", "目标", "打算", "计划", "准备", "希望", "梦想", "将来"],
        "extract_prompt": "提取用户当前目标/计划，只返回简短描述。如果没有明确目标，返回空字符串。",
    },
}


def detect_profile_updates(user_message: str) -> dict:
    """检测用户消息中是否包含需要更新的档案信息"""
    updates = {}
    for field, config in UPDATE_TRIGGERS.items():
        if any(kw in user_message for kw in config["keywords"]):
            updates[field] = config["extract_prompt"]
    return updates
