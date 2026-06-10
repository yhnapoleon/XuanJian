"""历史记录 API"""
import json
from datetime import date, datetime, timedelta
from fastapi import APIRouter, Header, Query
from db.session import get_session as get_db_session
from db.models import Session
from core.lunar_calendar import get_month_calendar, get_calendar_header
from api.auth import resolve_user_id

router = APIRouter()


def _safe_json(v: str | None) -> dict | None:
    """安全解析 JSON，不抛异常"""
    if not v:
        return None
    try:
        return json.loads(v)
    except (json.JSONDecodeError, TypeError):
        return None


def _session_payload(s: Session) -> dict:
    return {
        "id": s.id,
        "method": s.method,
        "question": s.question or "",
        "hexagram": _safe_json(s.hexagram_json),
        "target_date": s.target_date,
        "target_start": s.target_start,
        "target_end": s.target_end,
        "created_at": s.created_at.isoformat() if s.created_at else "",
        "created_timestamp": int(s.created_at.timestamp() * 1000) if s.created_at else 0,
        "effective_timestamp": _effective_timestamp(s.target_date),
    }


def _effective_timestamp(target_date: str | None) -> int:
    if not target_date:
        return 0
    try:
        d = date.fromisoformat(target_date[:10])
    except ValueError:
        return 0
    return int(datetime.combine(d, datetime.min.time()).timestamp() * 1000)


def _date_range(start: date, end: date):
    current = start
    while current <= end:
        yield current
        current += timedelta(days=1)


@router.get("/sessions")
async def list_sessions(
    limit: int = 50,
    method: str | None = None,
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """列出占卜记录，可按方法筛选"""
    user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        q = db.query(Session).filter(Session.user_id == user_id).order_by(Session.created_at.desc())
        if method:
            q = q.filter(Session.method == method)
        sessions = q.limit(limit).all()
        return [_session_payload(s) for s in sessions]
    except Exception:
        return []
    finally:
        db.close()


@router.get("/calendar")
async def calendar_view(
    year: int = Query(...),
    month: int = Query(...),
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """
    获取月历视图数据，含农历对照和每日记录标记。
    只返回 transient 方法（meihua/liuyao/lingqian）的记录日期。
    """
    user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        # 查询该月范围内所有 transient session 的 target_date / target range
        month_start = date(year, month, 1)
        if month == 12:
            next_month = date(year + 1, 1, 1)
        else:
            next_month = date(year, month + 1, 1)
        month_end = next_month - timedelta(days=1)
        start_date = month_start.isoformat()
        end_date = next_month.isoformat()

        sessions = (
            db.query(Session)
            .filter(
                Session.method.in_(["meihua", "liuyao", "lingqian"]),
                Session.user_id == user_id,
                Session.target_date.isnot(None) | Session.target_start.isnot(None),
                (
                    (Session.target_date >= start_date) & (Session.target_date < end_date)
                ) | (
                    (Session.target_start <= month_end.isoformat()) &
                    (Session.target_end >= month_start.isoformat())
                ),
            )
            .all()
        )
        # 收集有记录的日期
        record_dates = set()
        for session in sessions:
            range_start = session.target_start or session.target_date
            range_end = session.target_end or session.target_date
            if not range_start or not range_end:
                continue
            try:
                start = max(date.fromisoformat(range_start[:10]), month_start)
                end = min(date.fromisoformat(range_end[:10]), month_end)
            except ValueError:
                continue
            for day in _date_range(start, end):
                record_dates.add(day.isoformat())

        header = get_calendar_header(year, month)
        weeks = get_month_calendar(year, month, record_dates)

        return {
            "header": header,
            "weeks": weeks,
        }
    except Exception as e:
        return {"error": str(e), "header": {}, "weeks": []}
    finally:
        db.close()


@router.get("/by-date/{target_date}")
async def sessions_by_date(
    target_date: str,
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """获取某个测算目标日期的所有记录"""
    user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        sessions = (
            db.query(Session)
            .filter(Session.user_id == user_id, Session.target_date == target_date)
            .order_by(Session.created_at.desc())
            .all()
        )
        ranged = (
            db.query(Session)
            .filter(
                Session.target_start.isnot(None),
                Session.target_end.isnot(None),
                Session.user_id == user_id,
                Session.target_start <= target_date,
                Session.target_end >= target_date,
                Session.target_date != target_date,
            )
            .order_by(Session.created_at.desc())
            .all()
        )
        seen = set()
        payloads = []
        for s in sessions + ranged:
            if s.id in seen:
                continue
            seen.add(s.id)
            payloads.append(_session_payload(s))
        return payloads
    except Exception:
        return []
    finally:
        db.close()


@router.get("/session/{session_id}")
async def get_session_detail(
    session_id: str,
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """获取单次占卜详情"""
    from db.models import ChatMessage
    user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        session = db.query(Session).filter(Session.id == session_id, Session.user_id == user_id).first()
        if not session:
            return {"error": "session not found"}

        messages = (
            db.query(ChatMessage)
            .filter(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at)
            .all()
        )
        return {
            "id": session.id,
            "method": session.method,
            "question": session.question or "",
            "hexagram": _safe_json(session.hexagram_json),
            "messages": [
                {"role": m.role, "content": m.content}
                for m in messages
            ],
            "created_at": session.created_at.isoformat() if session.created_at else "",
        }
    except Exception:
        return {"error": "加载失败"}
    finally:
        db.close()


@router.delete("/clear")
async def clear_all_sessions(
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """清除所有占测记录"""
    from db.models import ChatMessage
    user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        session_ids = [sid for (sid,) in db.query(Session.id).filter(Session.user_id == user_id).all()]
        if session_ids:
            db.query(ChatMessage).filter(ChatMessage.session_id.in_(session_ids)).delete(synchronize_session=False)
        db.query(Session).filter(Session.user_id == user_id).delete()
        db.commit()
        return {"ok": True, "deleted": "all"}
    except Exception as e:
        return {"ok": False, "error": str(e)}
    finally:
        db.close()


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: str,
    user_id: str = Query(default="default"),
    authorization: str | None = Header(default=None),
):
    """删除单次占测记录"""
    from db.models import ChatMessage
    user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        session = db.query(Session).filter(Session.id == session_id, Session.user_id == user_id).first()
        if not session:
            return {"ok": False, "deleted": 0, "error": "session not found"}
        # 删除关联的聊天消息
        db.query(ChatMessage).filter(ChatMessage.session_id == session_id).delete()
        # 删除 session
        deleted = db.query(Session).filter(Session.id == session_id, Session.user_id == user_id).delete()
        db.commit()
        return {"ok": True, "deleted": deleted}
    except Exception as e:
        return {"ok": False, "error": str(e)}
    finally:
        db.close()
