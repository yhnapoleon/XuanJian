"""
爻光对话 API — LangGraph 编排 + SSE 流式
"""
import json
import sqlalchemy as sa
from fastapi import APIRouter, Header, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from agent.chat_graph import persist_assistant_message, prepare_chat
from core.llm_client import get_llm
from db.profile_manager import get_profile, save_profile, delete_profile, get_related_persons
from db.session import get_session as get_db_session
from db.models import ChatMessage, Session as DivSession
from api.auth import get_user_api_config, resolve_user_id

router = APIRouter()


class ChatRequest(BaseModel):
    session_id: str | None = None      # 对话 session id
    message: str                        # 用户消息
    user_id: str = "default"            # 用户标识
    history: list[dict] | None = None   # 对话历史 [{role, content}]


class CastResponse(BaseModel):
    """起卦后的结果注入"""
    session_id: str
    hexagram: dict
    initial_message: str


class ProfileRequest(BaseModel):
    user_id: str = "default"
    updates: dict


def _conversation_title(session: DivSession, first_user: str | None = None) -> str:
    title = (session.question or first_user or "").strip()
    if not title:
        return "新对话"
    return title[:32] + ("..." if len(title) > 32 else "")


def _message_payload(m: ChatMessage) -> dict:
    return {
        "id": f"db_{m.id}",
        "role": m.role,
        "content": m.content,
        "timestamp": int(m.created_at.timestamp() * 1000) if m.created_at else 0,
    }


@router.get("/conversations")
async def list_conversations(
    limit: int = Query(default=30, ge=1, le=100),
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """列出有聊天消息的对话会话，最近活跃在前。"""
    resolved_user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        rows = (
            db.query(DivSession)
            .join(ChatMessage, ChatMessage.session_id == DivSession.id)
            .filter(DivSession.user_id == resolved_user_id)
            .group_by(DivSession.id)
            .order_by(sa.func.max(ChatMessage.created_at).desc())
            .limit(limit)
            .all()
        )
        conversations = []
        for session in rows:
            messages = (
                db.query(ChatMessage)
                .filter(ChatMessage.session_id == session.id)
                .order_by(ChatMessage.created_at.asc())
                .all()
            )
            first_user = next((m.content for m in messages if m.role == "user"), "")
            last = messages[-1] if messages else None
            conversations.append({
                "id": session.id,
                "title": _conversation_title(session, first_user),
                "method": session.method,
                "preview": (last.content[:80] if last else ""),
                "message_count": len(messages),
                "created_at": session.created_at.isoformat() if session.created_at else "",
                "updated_at": last.created_at.isoformat() if last and last.created_at else "",
            })
        return {"ok": True, "conversations": conversations}
    except Exception as e:
        return {"ok": False, "error": str(e), "conversations": []}
    finally:
        db.close()


@router.get("/conversations/latest")
async def latest_conversation(
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """获取最近一次有聊天消息的对话，供应用启动时恢复。"""
    resolved_user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        session_id = (
            db.query(DivSession.id)
            .join(ChatMessage, ChatMessage.session_id == DivSession.id)
            .filter(DivSession.user_id == resolved_user_id)
            .group_by(DivSession.id)
            .order_by(sa.func.max(ChatMessage.created_at).desc())
            .limit(1)
            .scalar()
        )
        if not session_id:
            return {"ok": True, "conversation": None}
        return await get_conversation(session_id, user_id=resolved_user_id, authorization=authorization)
    finally:
        db.close()


@router.get("/conversations/{session_id}")
async def get_conversation(
    session_id: str,
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """获取单个对话及其消息。"""
    resolved_user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        session = db.query(DivSession).filter(DivSession.id == session_id, DivSession.user_id == resolved_user_id).first()
        if not session:
            return {"ok": False, "error": "conversation not found"}
        messages = (
            db.query(ChatMessage)
            .filter(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at.asc())
            .all()
        )
        if not messages:
            return {"ok": False, "error": "conversation empty"}
        first_user = next((m.content for m in messages if m.role == "user"), "")
        last = messages[-1]
        return {
            "ok": True,
            "conversation": {
                "id": session.id,
                "title": _conversation_title(session, first_user),
                "method": session.method,
                "messages": [_message_payload(m) for m in messages],
                "created_at": session.created_at.isoformat() if session.created_at else "",
                "updated_at": last.created_at.isoformat() if last.created_at else "",
            },
        }
    except Exception as e:
        return {"ok": False, "error": str(e)}
    finally:
        db.close()


@router.delete("/conversations/{session_id}")
async def delete_conversation(
    session_id: str,
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """删除对话。纯聊天 session 一并删除；占卜 session 仅删除聊天消息，保留占卜记录。"""
    resolved_user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        session = db.query(DivSession).filter(DivSession.id == session_id, DivSession.user_id == resolved_user_id).first()
        if not session:
            return {"ok": False, "error": "conversation not found"}
        deleted_messages = db.query(ChatMessage).filter(ChatMessage.session_id == session_id).delete()
        deleted_session = 0
        if session and session.method == "chat":
            deleted_session = db.query(DivSession).filter(DivSession.id == session_id, DivSession.user_id == resolved_user_id).delete()
        db.commit()
        return {"ok": True, "deleted_messages": deleted_messages, "deleted_session": deleted_session}
    except Exception as e:
        db.rollback()
        return {"ok": False, "error": str(e)}
    finally:
        db.close()


@router.get("/profile")
async def get_user_profile(user_id: str = Query(default="default"), authorization: str | None = Header(default=None)):
    """获取用户画像"""
    user_id = resolve_user_id(authorization, user_id)
    profile = get_profile(user_id)
    return {"ok": True, "profile": profile or {}}


@router.post("/profile")
async def update_user_profile(req: ProfileRequest, authorization: str | None = Header(default=None)):
    """更新用户画像"""
    profile = save_profile(resolve_user_id(authorization, req.user_id), req.updates)
    return {"ok": True, "profile": profile}


@router.delete("/profile")
async def delete_user_profile(user_id: str = Query(default="default"), authorization: str | None = Header(default=None)):
    """删除用户画像"""
    user_id = resolve_user_id(authorization, user_id)
    ok = delete_profile(user_id)
    return {"ok": ok}


# ════════════════════════════════════════
# 关联人员管理
# ════════════════════════════════════════

class RelatedPersonRequest(BaseModel):
    user_id: str = "default"
    name: str
    relationship: str  # 关系：父母/伴侣/子女/朋友等
    birth: dict | None = None  # {year,month,day,hour,minute,gender,lon,lat,locationName}
    notes: str | None = None

class RelatedPersonUpdate(BaseModel):
    name: str | None = None
    relationship: str | None = None
    birth: dict | None = None
    notes: str | None = None


@router.get("/profile/related")
async def get_related_persons_api(user_id: str = Query(default="default"), authorization: str | None = Header(default=None)):
    """获取所有关联人员"""
    user_id = resolve_user_id(authorization, user_id)
    persons = get_related_persons(user_id)
    return {"ok": True, "persons": persons}


@router.post("/profile/related")
async def add_related_person_api(req: RelatedPersonRequest, authorization: str | None = Header(default=None)):
    """添加关联人员"""
    from db.profile_manager import add_related_person
    data = {"name": req.name, "relationship": req.relationship, "notes": req.notes}
    if req.birth:
        data["birth"] = req.birth
    person = add_related_person(resolve_user_id(authorization, req.user_id), data)
    return {"ok": True, "person": person}


@router.put("/profile/related/{person_id}")
async def update_related_person_api(
    person_id: int,
    req: RelatedPersonUpdate,
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """更新关联人员"""
    from db.profile_manager import update_related_person
    data = {}
    if req.name is not None: data["name"] = req.name
    if req.relationship is not None: data["relationship"] = req.relationship
    if req.birth is not None: data["birth"] = req.birth
    if req.notes is not None: data["notes"] = req.notes
    person = update_related_person(person_id, data, user_id=resolve_user_id(authorization, user_id))
    if person:
        return {"ok": True, "person": person}
    return {"ok": False, "error": "not found"}


@router.delete("/profile/related/{person_id}")
async def delete_related_person_api(
    person_id: int,
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """删除关联人员"""
    from db.profile_manager import delete_related_person
    ok = delete_related_person(person_id, user_id=resolve_user_id(authorization, user_id))
    return {"ok": ok}


@router.post("/stream")
async def chat_stream(req: ChatRequest, authorization: str | None = Header(default=None)):
    """爻光 SSE 流式对话 —— 图编排后的流式输出"""
    req.user_id = resolve_user_id(authorization, req.user_id)
    prepared = await prepare_chat(req.model_dump())
    session_id = prepared["session_id"]
    messages = prepared["messages"]
    graph_action = prepared.get("action")

    async def generate():
        llm = get_llm(get_user_api_config(prepared.get("user_id")))
        raw_response = ""
        sent_response = ""
        try:
            async for token in llm.chat_stream(messages, temperature=0.85):
                raw_response += token
                clean = _strip_cast_markers(raw_response)
                if clean.startswith(sent_response):
                    delta = clean[len(sent_response):]
                else:
                    delta = clean
                sent_response = clean
                if delta:
                    yield f"data: {json.dumps({'token': delta, 'session_id': session_id})}\n\n"

            clean_response, done_payload = _postprocess_response(
                raw_response,
                session_id=session_id,
                graph_action=graph_action,
                prepared=prepared,
            )

            yield f"data: {json.dumps(done_payload)}\n\n"
            yield "data: [DONE]\n\n"

            # 保存清洗后的助手回复
            if clean_response:
                persist_assistant_message(session_id, clean_response)
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/intro")
async def intro(user_id: str = Query(default="default"), authorization: str | None = Header(default=None)):
    """获取爻光的开场白（非流式）—— 分新客/回头客"""
    user_id = resolve_user_id(authorization, user_id)
    profile = get_profile(user_id)
    related_persons = get_related_persons(user_id)
    if profile and related_persons:
        profile["related_persons"] = related_persons

    if profile and profile.get("name"):
        # 回头客 —— 引导八字/紫微
        name = profile.get("name", "")
        parts = [f'<p>哟，{name}——穷观阵已记下你的信息。</p>']
        if profile.get("birth"):
            parts.append('<p>正好，要不要让穷观阵为你排个八字，或者起一轮紫微星盘？全局命局一看便知。</p>')
        else:
            parts.append('<p>今儿想聊什么？还是来一卦？</p>')
        return {"ok": True, "message": "".join(parts), "show_profile_form": False, "has_profile": True}

    # 新客 —— 引导填档案
    intro_message = (
        '<p>哟，新面孔。爻光，仙舟「玉阙」戎韬将军——叫爻老板就行。</p>'
        '<p>既来此间，穷观阵得先认识你。来，点下面填个档：</p>'
    )
    return {"ok": True, "message": intro_message, "show_profile_form": False, "has_profile": False}


def _detect_cast_trigger(text: str) -> str | None:
    """检测 AI 回复中是否包含占卜触发标记，支持单花/双花"""
    import re
    match = re.search(r'\{?\{CAST:(meihua|liuyao|bazi|lingqian|ziwei)\}\}?', text)
    if match:
        return match.group(1)
    return None


def _strip_cast_markers(text: str) -> str:
    """移除 CAST 标记，不在聊天中显示"""
    import re
    return re.sub(r'\{?\{CAST:(?:meihua|liuyao|bazi|lingqian|ziwei)\}\}?', '', text).strip()


def _postprocess_response(
    raw_response: str,
    session_id: str,
    graph_action: dict | None = None,
    prepared: dict | None = None,
) -> tuple[str, dict]:
    """清洗模型输出并合并 LangGraph 结构化 action，生成 SSE done payload。"""
    clean_response = _strip_cast_markers(raw_response)
    cast_method = None
    if graph_action and graph_action.get("type") == "open_cast_component":
        cast_method = graph_action.get("method")

    done_payload = {"done": True, "session_id": session_id}
    if graph_action:
        done_payload["action"] = graph_action
    if cast_method:
        done_payload["cast_trigger"] = cast_method
    quality = _check_response_quality(clean_response, prepared or {})
    if quality["warnings"]:
        done_payload["quality_check"] = quality
    return clean_response, done_payload


def _check_response_quality(clean_response: str, prepared: dict) -> dict:
    """Lightweight post-generation checks for reading/knowledge answers."""
    intent = (prepared.get("intent") or {}).get("name")
    knowledge_used = bool(prepared.get("knowledge_context"))
    reading_strategy = (prepared.get("reading_plan") or {}).get("strategy")
    requires_citation = knowledge_used or intent in {"reading_existing", "knowledge_qa", "school_switch"}
    warnings: list[str] = []

    if requires_citation:
        has_quote = "「" in clean_response and "」" in clean_response
        has_plain_explain = any(marker in clean_response for marker in ["——", "这是说", "意思是", "也就是说", "白话"])
        if not has_quote:
            warnings.append("missing_classic_quote")
        if not has_plain_explain:
            warnings.append("missing_plain_explanation")

    if reading_strategy == "ziwei_strategy" and "宫" not in clean_response:
        warnings.append("ziwei_palace_analysis_missing")

    return {"ok": not warnings, "warnings": warnings}
