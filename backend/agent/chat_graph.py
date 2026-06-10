"""
LangGraph chat orchestration for XuanJian.

This module owns the chatbot business flow:
input normalization, context loading, intent routing, profile updates,
knowledge planning, reading strategy selection, component actions, and
final LLM message assembly. The FastAPI route only streams the prepared
LLM request and emits compatible SSE events.
"""
from __future__ import annotations

import json
import re
import uuid
from datetime import date, timedelta
from typing import Any, Literal, TypedDict

try:
    from langgraph.graph import END, StateGraph
except ImportError:  # pragma: no cover - lightweight local fallback
    END = "__end__"

    class StateGraph:
        def __init__(self, state_type: type):
            self._nodes = {}
            self._edges = {}
            self._entry = None

        def add_node(self, name: str, fn):
            self._nodes[name] = fn

        def set_entry_point(self, name: str):
            self._entry = name

        def add_edge(self, start: str, end: str):
            self._edges[start] = end

        def add_conditional_edges(self, start: str, router, mapping: dict):
            self._edges[start] = (router, mapping)

        def compile(self):
            graph = self

            class CompiledGraph:
                async def ainvoke(self, state: dict):
                    current = graph._entry
                    while current and current != END:
                        result = graph._nodes[current](state)
                        state.update(result or {})
                        edge = graph._edges.get(current)
                        if isinstance(edge, tuple):
                            router, mapping = edge
                            current = mapping.get(router(state))
                        else:
                            current = edge
                    return state

            return CompiledGraph()

from db.models import ChatMessage, Session as DivSession
from db.profile_manager import (
    apply_update_from_message,
    get_profile,
    get_related_persons,
)
from db.session import get_session as get_db_session
from persona.yaoguang import build_system_prompt, recommend_method
from agent.response_standards import get_response_standard


IntentName = Literal[
    "casual_chat",
    "profile_update",
    "knowledge_qa",
    "reading_existing",
    "cast_request",
    "cast_recommendation",
    "school_switch",
]


class ChatGraphInput(TypedDict, total=False):
    session_id: str | None
    user_id: str
    message: str
    history: list[dict[str, Any]] | None


class Intent(TypedDict, total=False):
    name: IntentName
    method: str | None
    school: str | None
    topic: str | None
    confidence: float
    reason: str


class KnowledgePlan(TypedDict, total=False):
    should_retrieve: bool
    method: str | None
    school: str | None
    schools: list[str]
    targets: list[str]
    topic: str | None
    reason: str


class ReadingPlan(TypedDict, total=False):
    method: str | None
    strategy: str
    focus: list[str]
    instructions: str


class ChatAction(TypedDict, total=False):
    type: str
    method: str
    reason: str
    prefill: dict[str, Any]


class ChatGraphState(TypedDict, total=False):
    session_id: str
    user_id: str
    message: str
    history: list[dict[str, Any]]
    profile: dict[str, Any] | None
    divination_history: list[dict[str, Any]]
    latest_divination: dict[str, Any] | None
    selected_divination: dict[str, Any] | None
    incoming_cast_result: dict[str, Any] | None
    intent: Intent
    profile_patch_planned: bool
    profile_updated: bool
    knowledge_plan: KnowledgePlan
    knowledge_context: str
    reading_plan: ReadingPlan
    action: ChatAction | None
    action_emitted: bool
    recommendation: dict[str, str] | None
    response_context: str
    messages: list[dict[str, str]]


VALID_CAST_METHODS = {"meihua", "liuyao", "bazi", "lingqian", "ziwei"}
SCHOOL_KEYWORDS = {"三合": "sanhe", "飞星": "feixing", "中州": "zhongzhou"}
METHOD_LABELS = {
    "meihua": "梅花易数",
    "liuyao": "六爻纳甲",
    "bazi": "八字排盘",
    "lingqian": "灵签",
    "ziwei": "紫微斗数",
}
METHOD_KEYWORDS = {
    "ziwei": ["紫微", "斗数", "星盘", "命盘", "宫位", "三方四正", "四化"],
    "bazi": ["八字", "四柱", "日主", "十神", "大运", "喜用神"],
    "liuyao": ["六爻", "纳甲", "世应", "用神", "六亲", "动爻"],
    "meihua": ["梅花", "梅花易数", "本卦", "变卦", "互卦"],
    "lingqian": ["灵签", "抽签", "签文", "求签"],
}
CAST_REQUEST_KEYWORDS = [
    "起卦", "算一卦", "占一卦", "排盘", "帮我算", "给我算", "测一下",
    "看看我的", "算算", "占卜", "抽签", "来一签",
]
READING_KEYWORDS = [
    "解读", "解释", "怎么看", "怎么说", "分析", "细说", "展开讲",
    "继续说", "这个盘", "这个卦", "上一卦", "刚才",
]
KNOWLEDGE_KEYWORDS = [
    "是什么", "什么意思", "区别", "流派", "原理", "为什么", "怎么理解",
    "讲讲", "介绍", "知识", "术语",
]
PROFILE_KEYWORDS = [
    "我叫", "我是", "我做", "我从事", "换工作", "跳槽", "分手", "恋爱",
    "结婚", "单身", "最近在学", "我的目标", "我想",
]


def _normalize_input(state: ChatGraphState) -> dict[str, Any]:
    history = state.get("history") or []
    message = (state.get("message") or "").strip()
    incoming = _parse_cast_result_tag(message)
    return {
        "session_id": state.get("session_id") or str(uuid.uuid4()),
        "user_id": state.get("user_id") or "default",
        "message": message,
        "history": history[-30:],
        "incoming_cast_result": incoming,
    }


def _load_context(state: ChatGraphState) -> dict[str, Any]:
    user_id = state.get("user_id") or "default"
    profile = get_profile(user_id)
    related_persons = get_related_persons(user_id)
    if profile and related_persons:
        profile = dict(profile)
        profile["related_persons"] = related_persons

    divination_history: list[dict[str, Any]] = []
    reference_date = _infer_reference_date(state.get("message", "")) or date.today()
    db = None
    try:
        from db.models import Session as DivSession

        db = get_db_session()
        rows = (
            db.query(DivSession)
            .filter(DivSession.method.in_(list(VALID_CAST_METHODS)))
            .filter(DivSession.hexagram_json.isnot(None))
            .filter(DivSession.user_id == user_id)
            .order_by(DivSession.created_at.desc())
            .limit(100)
            .all()
        )
        for item in rows:
            if not _is_context_relevant_for_date(item, reference_date):
                continue
            initial = ""
            hx_data: dict[str, Any] = {}
            try:
                if item.hexagram_json:
                    hx_data = json.loads(item.hexagram_json)
                    initial = hx_data.get("summary", "") or hx_data.get("initial_message", "") or ""
            except Exception:
                hx_data = {}

            divination_history.append({
                "method": item.method or "",
                "target_date": item.target_date or "",
                "target_start": item.target_start or "",
                "target_end": item.target_end or "",
                "created_at": item.created_at.isoformat() if item.created_at else "",
                "question": item.question or "",
                "initial_message": initial,
                "hexagram": hx_data,
                "school": hx_data.get("school") if isinstance(hx_data, dict) else None,
                "_hexagram_raw": item.hexagram_json or "",
            })
    except Exception:
        pass
    finally:
        if db is not None:
            db.close()

    incoming = state.get("incoming_cast_result")
    latest = next((item for item in divination_history if item.get("_hexagram_raw")), None)
    return {
        "profile": profile,
        "divination_history": divination_history,
        "latest_divination": latest,
        "selected_divination": incoming or latest,
    }


def _persist_user_message(state: ChatGraphState) -> dict[str, Any]:
    db = get_db_session()
    try:
        storage_content = _storage_content_for_user_message(state)
        existing = db.query(DivSession).filter(
            DivSession.id == state["session_id"],
            DivSession.user_id == (state.get("user_id") or "default"),
        ).first()
        if existing is None:
            title = storage_content.strip()
            db.add(DivSession(
                id=state["session_id"],
                user_id=state.get("user_id") or "default",
                method="chat",
                question=title[:80] if title else "新对话",
            ))
            db.flush()
        db.add(ChatMessage(
            session_id=state["session_id"],
            role="user",
            content=storage_content,
        ))
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()
    return {}


def _storage_content_for_user_message(state: ChatGraphState) -> str:
    incoming = state.get("incoming_cast_result")
    if not incoming:
        return state.get("message", "")
    method = incoming.get("method") or ""
    method_label = incoming.get("method_label") or METHOD_LABELS.get(method, method or "占卜结果")
    school_label = incoming.get("school_label") or incoming.get("school") or ""
    question = incoming.get("question") or ""
    summary = incoming.get("initial_message") or ""
    label = method_label + (f" · {school_label}" if school_label else "")
    parts = [f"（已将{label}发给爻光解读）"]
    if question:
        parts.append(f"问题：{question}")
    if summary:
        parts.append(summary)
    return "\n".join(parts)


def _classify_intent(state: ChatGraphState) -> dict[str, Intent]:
    message = state.get("message", "")
    method = _detect_method(message)
    school = _detect_school(message)
    incoming = state.get("incoming_cast_result")
    latest = state.get("latest_divination")
    has_latest = bool(latest and latest.get("_hexagram_raw"))
    reusable = _find_reusable_divination(state, method)
    wants_recast = _has_recast_word(message)

    if incoming:
        intent: Intent = {
            "name": "reading_existing",
            "method": incoming.get("method"),
            "school": incoming.get("school"),
            "topic": _detect_topic(message),
            "confidence": 0.99,
            "reason": "本轮消息包含结构化卦象/排盘结果",
        }
    elif school and has_latest and latest.get("method") == "ziwei" and not wants_recast:
        intent: Intent = {
            "name": "school_switch",
            "method": "ziwei",
            "school": school,
            "topic": _detect_topic(message),
            "confidence": 0.95,
            "reason": "用户要求切换紫微流派视角",
        }
    elif reusable and not wants_recast and _should_reuse_existing_divination(message, method, reusable):
        intent = {
            "name": "reading_existing",
            "method": reusable.get("method"),
            "school": school or reusable.get("school"),
            "topic": _detect_topic(message),
            "confidence": 0.9,
            "reason": "已存在可用于回答本轮问题的占卜/排盘结果，直接复用，不重复打开组件",
        }
    elif _looks_like_cast_request(message):
        chosen = method or _method_from_recommendation(state)
        intent = {
            "name": "cast_request" if chosen else "cast_recommendation",
            "method": chosen,
            "school": school,
            "topic": _detect_topic(message),
            "confidence": 0.86 if chosen else 0.65,
            "reason": "用户表达了起卦或排盘需求",
        }
    elif has_latest and (_looks_like_reading_request(message) or school):
        intent = {
            "name": "reading_existing",
            "method": method or latest.get("method"),
            "school": school,
            "topic": _detect_topic(message),
            "confidence": 0.82,
            "reason": "用户在追问已有卦盘或要求继续解读",
        }
    elif _looks_like_profile_update(message):
        intent = {
            "name": "profile_update",
            "method": method,
            "school": school,
            "topic": _detect_topic(message),
            "confidence": 0.72,
            "reason": "用户消息包含可能需要同步到画像的信息",
        }
    elif _looks_like_knowledge_question(message):
        intent = {
            "name": "knowledge_qa",
            "method": method or (latest.get("method") if latest else None),
            "school": school,
            "topic": _detect_topic(message),
            "confidence": 0.78,
            "reason": "用户在询问术语、流派或理论知识",
        }
    else:
        recommendation = _recommend_from_state(state)
        intent = {
            "name": "cast_recommendation" if recommendation else "casual_chat",
            "method": recommendation.get("method") if recommendation else method,
            "school": school,
            "topic": _detect_topic(message),
            "confidence": 0.58 if recommendation else 0.7,
            "reason": "普通对话" if not recommendation else recommendation.get("reason", ""),
        }

    return {"intent": intent}


def _profile_patch_planner(state: ChatGraphState) -> dict[str, Any]:
    return {"profile_patch_planned": state.get("intent", {}).get("name") == "profile_update"}


def _save_profile_patch(state: ChatGraphState) -> dict[str, Any]:
    if not state.get("profile_patch_planned"):
        return {"profile_updated": False}

    updates = apply_update_from_message(
        state.get("user_id") or "default",
        state.get("message", ""),
    )
    if not updates:
        return {"profile_updated": False}

    profile = get_profile(state.get("user_id") or "default")
    related_persons = get_related_persons(state.get("user_id") or "default")
    if profile and related_persons:
        profile = dict(profile)
        profile["related_persons"] = related_persons
    return {"profile": profile, "profile_updated": True}


def _conversation_context(state: ChatGraphState) -> dict[str, Any]:
    recommendation = None
    if state.get("intent", {}).get("name") == "cast_recommendation":
        recommendation = _recommend_from_state(state)
        if recommendation and recommendation.get("method") not in VALID_CAST_METHODS:
            recommendation = None
    return {
        "recommendation": recommendation,
        "reading_plan": {
            "method": state.get("intent", {}).get("method"),
            "strategy": "conversation_strategy",
            "focus": [],
            "instructions": "以爻光人格进行简洁回应，优先贴合用户情绪和画像。",
        },
        "knowledge_plan": {
            "should_retrieve": False,
            "method": state.get("intent", {}).get("method"),
            "school": state.get("intent", {}).get("school"),
            "schools": [],
            "targets": [],
            "topic": state.get("intent", {}).get("topic"),
            "reason": state.get("intent", {}).get("reason", ""),
        },
        "knowledge_context": "",
    }


def _select_reading_target(state: ChatGraphState) -> dict[str, Any]:
    intent = state.get("intent", {})
    requested_method = intent.get("method")
    history = state.get("divination_history", [])

    selected = state.get("incoming_cast_result") or state.get("latest_divination")
    if requested_method:
        selected = next(
            (item for item in history if item.get("method") == requested_method and item.get("_hexagram_raw")),
            selected,
        )
    if intent.get("name") == "reading_existing" and not selected:
        selected = _find_reusable_divination(state, requested_method, allow_any=True)
    return {"selected_divination": selected}


def _reading_strategy_router(state: ChatGraphState) -> dict[str, ReadingPlan]:
    selected = state.get("selected_divination") or {}
    method = state.get("intent", {}).get("method") or selected.get("method")

    strategies = {
        "meihua": {
            "strategy": "zhouyi_strategy",
            "focus": ["本卦", "变卦", "动爻", "卦辞爻辞", "现实建议"],
            "instructions": "以本卦定局、变卦看趋势，动爻为转折点；引用卦辞爻辞后必须白话解释。",
        },
        "lingqian": {
            "strategy": "zhouyi_strategy",
            "focus": ["签文", "对应卦象", "吉凶倾向", "行动建议"],
            "instructions": "先解释签文和对应卦象，再落到用户当前问题，不要恐吓式断语。",
        },
        "liuyao": {
            "strategy": "liuyao_strategy",
            "focus": ["用神", "世应", "六亲", "六神", "动变", "旺衰"],
            "instructions": "按六爻纳甲逻辑解读，优先讲用神、世应、动爻与月日旺衰。",
        },
        "bazi": {
            "strategy": "bazi_strategy",
            "focus": ["日主", "五行", "十神", "格局", "喜用神", "大运"],
            "instructions": "先讲命盘本身，不要一上来硬套职业目标；需要个性化建议时先询问。",
        },
        "ziwei": {
            "strategy": "ziwei_strategy",
            "focus": ["命宫", "身宫", "三方四正", "四化", "大限流年", "流派差异"],
            "instructions": "星曜和宫位必须原样使用排盘数据；按当前流派说明重点，切流派时聚焦差异。",
        },
    }
    plan = strategies.get(method or "", {
        "strategy": "conversation_strategy",
        "focus": [],
        "instructions": "以爻光人格进行简洁回应。",
    })
    return {"reading_plan": {"method": method, **plan}}


def _zhouyi_strategy(state: ChatGraphState) -> dict[str, ReadingPlan]:
    method = state.get("reading_plan", {}).get("method")
    return {
        "reading_plan": {
            "method": method,
            "strategy": "zhouyi_strategy",
            "focus": ["本卦", "变卦", "动爻", "卦辞爻辞", "现实建议"],
            "instructions": "以本卦定局、变卦看趋势，动爻为转折点；引用卦辞爻辞后必须白话解释。",
        }
    }


def _liuyao_strategy(state: ChatGraphState) -> dict[str, ReadingPlan]:
    return {
        "reading_plan": {
            "method": "liuyao",
            "strategy": "liuyao_strategy",
            "focus": ["用神", "世应", "六亲", "六神", "动变", "旺衰"],
            "instructions": "按六爻纳甲逻辑解读，优先讲用神、世应、动爻与月日旺衰。",
        }
    }


def _bazi_strategy(state: ChatGraphState) -> dict[str, ReadingPlan]:
    return {
        "reading_plan": {
            "method": "bazi",
            "strategy": "bazi_strategy",
            "focus": ["日主", "五行", "十神", "格局", "喜用神", "大运"],
            "instructions": "先讲命盘本身，不要一上来硬套职业目标；需要个性化建议时先询问。",
        }
    }


def _ziwei_strategy(state: ChatGraphState) -> dict[str, ReadingPlan]:
    return {
        "reading_plan": {
            "method": "ziwei",
            "strategy": "ziwei_strategy",
            "focus": ["命宫", "身宫", "三方四正", "四化", "大限流年", "流派差异"],
            "instructions": "星曜和宫位必须原样使用排盘数据；按当前流派说明重点，切流派时聚焦差异。",
        }
    }


def _knowledge_query_planner(state: ChatGraphState) -> dict[str, KnowledgePlan]:
    intent = state.get("intent", {})
    selected = state.get("selected_divination")
    method = intent.get("method") or state.get("reading_plan", {}).get("method")
    if not method and selected:
        method = selected.get("method")

    should_retrieve = intent.get("name") in {
        "knowledge_qa",
        "reading_existing",
        "school_switch",
    } or bool(selected and method)

    school = intent.get("school")
    if not school and selected and selected.get("method") == "ziwei":
        school = selected.get("school") or (selected.get("hexagram") or {}).get("school", "zhongzhou")

    targets = _extract_targets(state.get("message", ""), selected)
    return {
        "knowledge_plan": {
            "should_retrieve": should_retrieve,
            "method": method,
            "school": school,
            "schools": _detect_schools(state.get("message", "")),
            "targets": targets,
            "topic": intent.get("topic"),
            "reason": intent.get("reason", ""),
        }
    }


def _retrieve_knowledge(state: ChatGraphState) -> dict[str, str]:
    plan = state.get("knowledge_plan") or {}
    if not plan.get("should_retrieve"):
        return {"knowledge_context": ""}

    method = plan.get("method")
    selected = state.get("selected_divination") or state.get("latest_divination")
    if not method or not selected:
        return {"knowledge_context": _knowledge_hint_only(plan)}

    try:
        from knowledge.retriever import get_retriever

        hx_data = selected.get("hexagram") or json.loads(selected.get("_hexagram_raw") or "{}")
        schools = plan.get("schools") or []
        if method == "ziwei" and len(schools) > 1:
            parts = [
                get_retriever().retrieve(method, hx_data, school=school)
                for school in schools
            ]
            text = "\n\n".join(part for part in parts if part)
        else:
            text = get_retriever().retrieve(method, hx_data, school=plan.get("school"))
        if not text:
            return {"knowledge_context": _knowledge_hint_only(plan)}
        return {"knowledge_context": _trim_context(text, max_chars=14000)}
    except Exception:
        return {"knowledge_context": _knowledge_hint_only(plan)}


def _component_router(state: ChatGraphState) -> dict[str, Any]:
    intent = state.get("intent", {})
    action: ChatAction | None = None
    recommendation = None

    if intent.get("name") == "cast_request" and intent.get("method") in VALID_CAST_METHODS:
        method = intent["method"]
        action = {
            "type": "open_cast_component",
            "method": method,
            "reason": intent.get("reason", "用户明确要求起卦或排盘"),
            "prefill": {
                "question": state.get("message", ""),
                "school": intent.get("school") or ("zhongzhou" if method == "ziwei" else None),
            },
        }
    elif intent.get("name") == "cast_recommendation":
        recommendation = _recommend_from_state(state)
        if recommendation and recommendation.get("method") not in VALID_CAST_METHODS:
            recommendation = None

    return {"action": action, "recommendation": recommendation}


def _emit_component_action(state: ChatGraphState) -> dict[str, Any]:
    return {"action_emitted": bool(state.get("action"))}


def _build_response_context(state: ChatGraphState) -> dict[str, str]:
    blocks: list[str] = []
    intent = state.get("intent") or {}
    blocks.append(
        "## 对话编排结果\n"
        f"- intent: {intent.get('name')}\n"
        f"- reason: {intent.get('reason', '')}\n"
        f"- topic: {intent.get('topic') or '未识别'}"
    )

    if state.get("profile_updated"):
        blocks.append("## 画像更新\n用户档案已根据本轮消息同步。回复中可自然说明「已同步至穷观阵」。")

    reading_plan = state.get("reading_plan") or {}
    if reading_plan.get("strategy") and reading_plan.get("strategy") != "conversation_strategy":
        focus = "、".join(reading_plan.get("focus") or [])
        blocks.append(
            "## 解读策略\n"
            f"- method: {reading_plan.get('method')}\n"
            f"- strategy: {reading_plan.get('strategy')}\n"
            f"- focus: {focus}\n"
            f"- instructions: {reading_plan.get('instructions', '')}"
        )

    selected = state.get("selected_divination")
    if selected and intent.get("name") in {"reading_existing", "school_switch"}:
        method = selected.get("method")
        method_label = METHOD_LABELS.get(method, method or "占卜")
        school = selected.get("school") or (selected.get("hexagram") or {}).get("school")
        blocks.append(
            "## 已复用占卜记录\n"
            f"- method: {method_label}\n"
            f"- school: {school or '未指定'}\n"
            f"- target_date: {selected.get('target_date') or '未指定'}\n"
            f"- target_start: {selected.get('target_start') or '未指定'}\n"
            f"- target_end: {selected.get('target_end') or '未指定'}\n"
            f"- created_at: {selected.get('created_at') or '未指定'}\n"
            f"- question: {selected.get('question') or '未记录'}\n"
            f"- summary: {selected.get('initial_message') or '无摘要'}\n"
            "本轮不得要求用户重新起卦或排盘，也不得触发占卜组件；直接基于该记录和知识库回答。"
        )

    standard = get_response_standard(
        reading_plan.get("method") or (state.get("knowledge_plan") or {}).get("method"),
        intent=intent.get("name"),
    )
    if standard and intent.get("name") in {"knowledge_qa", "reading_existing", "school_switch"}:
        blocks.append("## 回答标准\n" + standard)

    knowledge_plan = state.get("knowledge_plan") or {}
    if knowledge_plan.get("should_retrieve"):
        blocks.append(
            "## 知识检索计划\n"
            f"- method: {knowledge_plan.get('method')}\n"
            f"- school: {_format_schools(knowledge_plan)}\n"
            f"- topic: {knowledge_plan.get('topic') or '未指定'}\n"
            f"- targets: {'、'.join(knowledge_plan.get('targets') or []) or '未指定'}"
        )

    if state.get("action"):
        action = state["action"]
        blocks.append(
            "## 组件动作\n"
            f"系统将打开 {METHOD_LABELS.get(action['method'], action['method'])} 组件。"
            "你只需用一句话自然告知开始推演；不要输出 CAST 标记，也不要提前解读结果。"
        )
    elif state.get("recommendation"):
        rec = state["recommendation"]
        blocks.append(
            "## 组件推荐\n"
            f"可自然建议使用 {METHOD_LABELS.get(rec['method'], rec['method'])}。"
            f"推荐理由：{rec.get('reason', '')}。"
            "不要强迫用户；若用户同意，下一轮再打开组件。"
        )

    return {"response_context": "\n\n".join(blocks)}


def _build_messages(state: ChatGraphState) -> dict[str, list[dict[str, str]]]:
    system = build_system_prompt(
        state.get("profile"),
        divination_history=state.get("divination_history", []),
    )

    messages: list[dict[str, str]] = [{"role": "system", "content": system}]

    response_context = state.get("response_context")
    if response_context:
        messages.append({"role": "system", "content": response_context})

    knowledge_context = state.get("knowledge_context")
    if knowledge_context:
        messages.append({"role": "system", "content": knowledge_context})

    for msg in state.get("history", [])[-20:]:
        messages.append({
            "role": msg.get("role", "user"),
            "content": msg.get("content", ""),
        })

    messages.append({"role": "user", "content": state.get("message", "")})
    return {"messages": messages}


def build_chat_graph():
    graph = StateGraph(ChatGraphState)
    graph.add_node("normalize_input", _normalize_input)
    graph.add_node("load_context", _load_context)
    graph.add_node("persist_user_message", _persist_user_message)
    graph.add_node("classify_intent", _classify_intent)
    graph.add_node("conversation_context", _conversation_context)
    graph.add_node("profile_patch_planner", _profile_patch_planner)
    graph.add_node("save_profile_patch", _save_profile_patch)
    graph.add_node("select_reading_target", _select_reading_target)
    graph.add_node("reading_strategy_router", _reading_strategy_router)
    graph.add_node("zhouyi_strategy", _zhouyi_strategy)
    graph.add_node("liuyao_strategy", _liuyao_strategy)
    graph.add_node("bazi_strategy", _bazi_strategy)
    graph.add_node("ziwei_strategy", _ziwei_strategy)
    graph.add_node("knowledge_query_planner", _knowledge_query_planner)
    graph.add_node("retrieve_knowledge", _retrieve_knowledge)
    graph.add_node("component_router", _component_router)
    graph.add_node("emit_component_action", _emit_component_action)
    graph.add_node("build_response_context", _build_response_context)
    graph.add_node("build_messages", _build_messages)

    graph.set_entry_point("normalize_input")
    graph.add_edge("normalize_input", "load_context")
    graph.add_edge("load_context", "persist_user_message")
    graph.add_edge("persist_user_message", "classify_intent")
    graph.add_conditional_edges("classify_intent", _route_intent, {
        "conversation": "conversation_context",
        "profile": "profile_patch_planner",
        "knowledge": "knowledge_query_planner",
        "reading": "select_reading_target",
        "component": "component_router",
    })
    graph.add_edge("conversation_context", "build_response_context")
    graph.add_edge("profile_patch_planner", "save_profile_patch")
    graph.add_edge("save_profile_patch", "conversation_context")
    graph.add_edge("select_reading_target", "reading_strategy_router")
    graph.add_conditional_edges("reading_strategy_router", _route_reading_strategy, {
        "zhouyi": "zhouyi_strategy",
        "liuyao": "liuyao_strategy",
        "bazi": "bazi_strategy",
        "ziwei": "ziwei_strategy",
        "conversation": "conversation_context",
    })
    graph.add_edge("zhouyi_strategy", "knowledge_query_planner")
    graph.add_edge("liuyao_strategy", "knowledge_query_planner")
    graph.add_edge("bazi_strategy", "knowledge_query_planner")
    graph.add_edge("ziwei_strategy", "knowledge_query_planner")
    graph.add_edge("knowledge_query_planner", "retrieve_knowledge")
    graph.add_edge("retrieve_knowledge", "build_response_context")
    graph.add_edge("component_router", "emit_component_action")
    graph.add_edge("emit_component_action", "build_response_context")
    graph.add_edge("build_response_context", "build_messages")
    graph.add_edge("build_messages", END)
    return graph.compile()


_chat_graph = None


def get_chat_graph():
    global _chat_graph
    if _chat_graph is None:
        _chat_graph = build_chat_graph()
    return _chat_graph


async def prepare_chat(req: ChatGraphInput) -> ChatGraphState:
    state: ChatGraphState = {
        "session_id": req.get("session_id"),
        "user_id": req.get("user_id") or "default",
        "message": req.get("message", ""),
        "history": req.get("history") or [],
    }
    return await get_chat_graph().ainvoke(state)


def persist_assistant_message(session_id: str, content: str) -> None:
    if not content:
        return

    db = get_db_session()
    try:
        db.add(ChatMessage(session_id=session_id, role="assistant", content=content))
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


def _route_intent(state: ChatGraphState) -> str:
    name = state.get("intent", {}).get("name")
    if name == "profile_update":
        return "profile"
    if name == "knowledge_qa":
        return "knowledge"
    if name in {"reading_existing", "school_switch"}:
        return "reading"
    if name == "cast_request":
        return "component"
    return "conversation"


def _route_reading_strategy(state: ChatGraphState) -> str:
    method = state.get("reading_plan", {}).get("method")
    if method in {"meihua", "lingqian"}:
        return "zhouyi"
    if method == "liuyao":
        return "liuyao"
    if method == "bazi":
        return "bazi"
    if method == "ziwei":
        return "ziwei"
    return "conversation"


def _parse_cast_result_tag(message: str) -> dict[str, Any] | None:
    match = re.search(
        r"<XUANJIAN_CAST_RESULT>\s*(\{[\s\S]*?\})\s*</XUANJIAN_CAST_RESULT>",
        message,
    )
    if not match:
        return None

    try:
        payload = json.loads(match.group(1))
    except Exception:
        return None

    if payload.get("kind") != "divination_result":
        return None

    method = payload.get("method")
    if method not in VALID_CAST_METHODS:
        return None

    hexagram = payload.get("hexagram") or {}
    if method == "ziwei" and payload.get("school") and isinstance(hexagram, dict):
        hexagram = dict(hexagram)
        hexagram["school"] = payload.get("school")

    return {
        "method": method,
        "target_date": payload.get("target_date") or "",
        "target_start": payload.get("target_start") or "",
        "target_end": payload.get("target_end") or "",
        "created_at": payload.get("created_at") or "",
        "question": payload.get("question") or "",
        "initial_message": payload.get("summary") or "",
        "school": payload.get("school"),
        "school_label": payload.get("school_label"),
        "method_label": payload.get("method_label"),
        "hexagram": hexagram,
        "_hexagram_raw": json.dumps(hexagram, ensure_ascii=False),
        "_source": "message_tag",
    }


def _detect_method(text: str) -> str | None:
    for method, keywords in METHOD_KEYWORDS.items():
        if any(keyword in text for keyword in keywords):
            return method
    return None


def _detect_school(text: str) -> str | None:
    schools = _detect_schools(text)
    return schools[0] if len(schools) == 1 else None


def _detect_schools(text: str) -> list[str]:
    return [school for keyword, school in SCHOOL_KEYWORDS.items() if keyword in text]


def _detect_topic(text: str) -> str | None:
    topic_keywords = [
        ("career", ["工作", "事业", "求职", "跳槽", "创业", "行业", "offer"]),
        ("relationship", ["感情", "恋爱", "分手", "复合", "婚姻", "对象", "伴侣"]),
        ("wealth", ["钱", "财", "收入", "投资", "副业"]),
        ("health", ["健康", "身体", "疾病", "睡眠", "焦虑"]),
        ("study", ["学习", "考试", "考研", "读书", "课程"]),
        ("family", ["家人", "父母", "孩子", "亲人"]),
    ]
    for topic, keywords in topic_keywords:
        if any(keyword in text for keyword in keywords):
            return topic
    return None


def _find_reusable_divination(
    state: ChatGraphState,
    method: str | None = None,
    allow_any: bool = False,
) -> dict[str, Any] | None:
    history = [
        item for item in state.get("divination_history", [])
        if item.get("method") in VALID_CAST_METHODS and item.get("_hexagram_raw")
    ]
    if not history:
        return None

    reference_date = _infer_reference_date(state.get("message", "")) or date.today()

    if method:
        return next(
            (
                item for item in history
                if item.get("method") == method and _history_item_matches_date(item, reference_date)
            ),
            next((item for item in history if item.get("method") == method), None),
        )

    latest = state.get("latest_divination")
    if allow_any and latest and latest.get("_hexagram_raw"):
        return latest

    topic = _detect_topic(state.get("message", ""))
    if topic:
        for stable_method in ("bazi", "ziwei"):
            found = next((item for item in history if item.get("method") == stable_method), None)
            if found:
                return found
    return latest if allow_any else None


def _parse_date_text(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


def _infer_reference_date(text: str) -> date | None:
    today = date.today()
    if not text:
        return None

    explicit = re.search(r"(20\d{2}|19\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})日?", text)
    if explicit:
        try:
            return date(int(explicit.group(1)), int(explicit.group(2)), int(explicit.group(3)))
        except ValueError:
            pass

    md = re.search(r"(?<!\d)(\d{1,2})月(\d{1,2})[日号]?", text)
    if md:
        try:
            result = date(today.year, int(md.group(1)), int(md.group(2)))
            if result < today - timedelta(days=180):
                result = date(today.year + 1, result.month, result.day)
            return result
        except ValueError:
            pass

    relative = {
        "大后天": 3,
        "后天": 2,
        "明天": 1,
        "今天": 0,
        "当天": 0,
        "昨天": -1,
        "昨日": -1,
        "前天": -2,
    }
    for keyword, offset in relative.items():
        if keyword in text:
            return today + timedelta(days=offset)

    if "下周" in text:
        return today + timedelta(days=(7 - today.weekday()))
    if "周末" in text:
        return today + timedelta(days=(5 - today.weekday()) % 7)
    if "下月" in text or "下个月" in text:
        year = today.year + (1 if today.month == 12 else 0)
        month = 1 if today.month == 12 else today.month + 1
        return date(year, month, 1)
    if "明年" in text:
        return date(today.year + 1, 1, 1)
    return None


def _is_context_relevant_for_date(item: Any, reference: date) -> bool:
    method = getattr(item, "method", "") or ""
    if method in {"bazi", "ziwei"}:
        return True

    start = _parse_date_text(getattr(item, "target_start", None) or getattr(item, "target_date", None))
    end = _parse_date_text(getattr(item, "target_end", None) or getattr(item, "target_date", None))
    if not start or not end:
        return False

    if start <= reference <= end:
        return True

    return abs((start - reference).days) <= 3 or abs((end - reference).days) <= 3


def _history_item_matches_date(item: dict[str, Any], reference: date) -> bool:
    if item.get("method") in {"bazi", "ziwei"}:
        return True
    start = _parse_date_text(item.get("target_start") or item.get("target_date"))
    end = _parse_date_text(item.get("target_end") or item.get("target_date"))
    if not start or not end:
        return False
    return start <= reference <= end or abs((start - reference).days) <= 3 or abs((end - reference).days) <= 3


def _should_reuse_existing_divination(
    message: str,
    requested_method: str | None,
    existing: dict[str, Any],
) -> bool:
    method = existing.get("method")
    if not method:
        return False
    if _has_recast_word(message):
        return False

    # Birth-based charts are stable. Do not ask the user to repan unless explicitly requested.
    if method in {"bazi", "ziwei"}:
        return True

    if requested_method and requested_method == method:
        return _looks_like_reading_request(message) or bool(_detect_topic(message))

    followup_terms = ["继续", "接着", "上面", "刚才", "这个", "那卦", "此卦", "这个盘", "这个签"]
    if any(term in message for term in followup_terms):
        return True

    return _looks_like_reading_request(message) and bool(_detect_topic(message))


def _looks_like_cast_request(text: str) -> bool:
    if any(keyword in text for keyword in CAST_REQUEST_KEYWORDS):
        return True
    return bool(re.search(r"(排|起|算|测|占).{0,4}(盘|卦|签|紫微|八字|六爻|梅花)", text))


def _looks_like_reading_request(text: str) -> bool:
    return any(keyword in text for keyword in READING_KEYWORDS)


def _looks_like_knowledge_question(text: str) -> bool:
    return any(keyword in text for keyword in KNOWLEDGE_KEYWORDS) or text.endswith("？") or text.endswith("?")


def _looks_like_profile_update(text: str) -> bool:
    return any(keyword in text for keyword in PROFILE_KEYWORDS)


def _has_recast_word(text: str) -> bool:
    return any(keyword in text for keyword in ["重新", "再排", "重排", "再起", "重新起"])


def _method_from_recommendation(state: ChatGraphState) -> str | None:
    recommendation = _recommend_from_state(state)
    if recommendation and recommendation.get("method") in VALID_CAST_METHODS:
        return recommendation["method"]
    return None


def _recommend_from_state(state: ChatGraphState) -> dict[str, str] | None:
    recent_texts = [m.get("content", "") for m in state.get("history", [])[-5:]]
    recent_texts.append(state.get("message", ""))
    return recommend_method(state.get("profile"), recent_texts)


def _extract_targets(message: str, selected: dict[str, Any] | None) -> list[str]:
    targets: list[str] = []
    explicit_terms = [
        "命宫", "身宫", "夫妻宫", "财帛宫", "官禄宫", "迁移宫", "福德宫",
        "父母宫", "兄弟宫", "子女宫", "疾厄宫", "交友宫",
        "紫微", "天府", "太阳", "太阴", "武曲", "天同", "廉贞", "天机",
        "破军", "七杀", "贪狼", "巨门", "天相", "天梁", "文昌", "文曲",
        "化禄", "化权", "化科", "化忌", "日主", "十神", "喜用神",
        "本卦", "变卦", "动爻", "世应", "用神",
    ]
    for term in explicit_terms:
        if term in message:
            targets.append(term)

    if selected:
        hx = selected.get("hexagram") or {}
        for key in ["name", "summary"]:
            value = hx.get(key)
            if isinstance(value, str) and value and value not in targets:
                targets.append(value[:20])

    return targets[:12]


def _knowledge_hint_only(plan: KnowledgePlan) -> str:
    if not plan.get("method"):
        return ""
    label = METHOD_LABELS.get(plan["method"], plan["method"])
    return (
        f"【穷观阵经阁 · 检索计划】\n"
        f"本轮围绕「{label}」回答。"
        f"流派：{_format_schools(plan)}；主题：{plan.get('topic') or '未指定'}；"
        f"目标：{'、'.join(plan.get('targets') or []) or '未指定'}。\n"
        "若缺少具体盘面或卦象，请先说明需要用户完成起卦/排盘。"
    )


def _trim_context(text: str, max_chars: int) -> str:
    if len(text) <= max_chars:
        return text
    return text[:max_chars] + "\n\n（经阁注：检索内容较长，已截取最相关的前半部分。）"


def _format_schools(plan: KnowledgePlan) -> str:
    schools = plan.get("schools") or []
    if schools:
        labels = {"sanhe": "三合", "feixing": "飞星", "zhongzhou": "中州"}
        return "、".join(labels.get(school, school) for school in schools)
    return plan.get("school") or "默认"
