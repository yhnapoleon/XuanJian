"""心理引导引擎 — 追问策略 + 冷读 + 用户画像"""

# 冷读策略库
COLD_READING_STATEMENTS = {
    "general": [
        "您是一个外表看起来{strong_trait}，但内心其实{soft_trait}的人。",
        "您最近似乎正站在一个十字路口——表面上是{a}的问题，但更深层是{b}的抉择。",
        "我感觉到您心中其实已经有了答案，只是还需要一个外在的声音来确认。",
        "您这次的犹豫，本质上不是选择困难，而是{insight}。",
        "卦象显示，您当前的状态并非无力，而是蓄力——就像弓箭拉满未发的那一刻。",
    ],
    "career": [
        "您的能力其实远超当前的位置，卦象说您是'潜龙'——但'勿用'的意思不是不能用，而是时机未到。",
        "您对现状的不满，恰恰说明您的上限不在这里。问题在于：是继续等待，还是主动求变？",
        "这个变爻指向官鬼宫位，您在职场中似乎遇到了一个关键人物——他对您的影响超出了职位本身。",
    ],
    "relationship": [
        "卦象中的{yao}爻似乎在说：你们之间有一个没有说开的话题，它在暗处影响着一切。",
        "咸卦主感——问题不在于爱不爱，而在于你们'感应'的频道是不是还对准着。",
        "您在这段关系中付出很多，但卦象提醒：过犹不及，'亢龙有悔'。",
    ],
    "wealth": [
        "财爻动而化退——近期有一笔进出，但真正的转机不在金额大小，而在您对'价值'的重新定义。",
        "卦象中兄弟爻暗动，暗示有人或事正在消耗您的资源——不是大事，但涓涓细流会成江河。",
    ],
    "health": [
        "坎为水，水主肾——卦象提醒您注意休息，但真正的'病根'可能不在身体，而在心累。",
        "坤卦厚德载物，您总是扛太多。卦象说：大地也需要休耕。",
    ],
}

# 追问策略模板
FOLLOWUP_STRATEGIES = {
    "explore": "能再多说说{aspect}吗？卦象需要您的回应才能更精准。",
    "reflect": "如果抛开卦象，您内心其实已经有了倾向——那个倾向指向什么？",
    "deepen": "您提到{keyword}，这让我想到卦象中的{connection}，这两者之间有关联吗？",
    "challenge": "卦象似乎在说和您相反的话——{contrast}，您怎么看这个矛盾？",
    "close": "如果只给您三条行动建议，您最希望它们回答什么问题？",
}


def get_cold_reading(dimension: str = "general", **kwargs) -> str:
    """根据维度获取冷读话术"""
    import random
    statements = COLD_READING_STATEMENTS.get(dimension, COLD_READING_STATEMENTS["general"])
    template = random.choice(statements)
    try:
        return template.format(**kwargs)
    except KeyError:
        return template


def get_followup(strategy: str = "explore", **kwargs) -> str:
    """获取追问话术"""
    template = FOLLOWUP_STRATEGIES.get(strategy, FOLLOWUP_STRATEGIES["explore"])
    try:
        return template.format(**kwargs)
    except KeyError:
        return template


def generate_direction_hints(preferences: list[dict] | None) -> str:
    """根据用户偏好生成追问方向提示"""
    if not preferences:
        return "请根据卦象自然引导，开放探索用户关心的话题。"

    dims = [p.get("dimension", "general") for p in preferences[:2]]
    dim_map = {
        "career": "事业方向、职场决策、能力施展",
        "relationship": "感情状态、人际关系、家庭和谐",
        "wealth": "财运趋势、投资决策、资源管理",
        "health": "身心健康、精力管理、生活节奏",
        "general": "综合运势、人生阶段、重要抉择",
    }

    hints = [dim_map.get(d, "当前状态") for d in dims]
    return f"请重点围绕以下方向追问：{'、'.join(hints)}。"


def build_user_profile_summary(history: list[dict]) -> str:
    """根据历史对话构建用户画像摘要"""
    if not history:
        return "新用户，尚无历史记录。"

    # 提取用户的所有发言
    user_msgs = [m.get("content", "") for m in history if m.get("role") == "user"]
    if not user_msgs:
        return "暂无足够信息。"
    
    # 简单的关键词统计
    keywords = {
        "career": ["工作", "事业", "职场", "老板", "同事", "跳槽", "加薪", "创业"],
        "relationship": ["感情", "恋爱", "分手", "伴侣", "对象", "婚姻", "家庭"],
        "wealth": ["钱", "财", "投资", "收入", "理财", "经济"],
        "health": ["身体", "健康", "睡眠", "疲惫", "焦虑", "压力"],
    }

    scores = {}
    all_text = " ".join(user_msgs)
    for dim, words in keywords.items():
        scores[dim] = sum(1 for w in words if w in all_text)

    if not any(scores.values()):
        return "用户暂未表露具体关注领域，保持开放探索。"

    ranked = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    top = [dim for dim, score in ranked if score > 0][:3]
    dim_names = {
        "career": "事业", "relationship": "感情/人际",
        "wealth": "财运", "health": "健康",
    }
    parts = [f"用户可能关注：{'、'.join(dim_names.get(d, d) for d in top)}"]
    return "；".join(parts)
