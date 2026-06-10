"""占卜 API"""
import uuid
import json
import urllib.request
import urllib.parse
import re
from datetime import date, datetime, timedelta
from fastapi import APIRouter, Header, Query
from pydantic import BaseModel

from divination.meihua import (
    cast_by_number, cast_by_time, cast_by_random,
    HexagramResult,
)
from divination.liuyao import cast_liuyao, LiuyaoResult
from divination.zhuanggua import zhuanggua_full, find_gong
from divination.lingqian import draw_qian, draw_by_number
from divination.bazi import calc_bazi
from divination.ziwei import calc_ziwei
from db.session import get_session as get_db_session
from db.models import Session
from api.auth import resolve_user_id

router = APIRouter()


class CastRequest(BaseModel):
    user_id: str = "default"
    method: str = "meihua"       # meihua | liuyao | lingqian | bazi | ziwei
    sub_method: str = "number"   # number | time | random | external
    params: dict | None = None   # {"num1": 3, "num2": 8, "num3": 6}
    preferences: list | None = None  # 用户偏好 [{dimension, weight}]
    target_date: str | None = None   # 测算指向日期 (ISO: "2026-05-25")
    target_start: str | None = None  # 日期范围起始
    target_end: str | None = None    # 日期范围结束


class CastResponse(BaseModel):
    session_id: str
    hexagram: dict
    initial_message: str
    target_date: str
    target_start: str | None = None
    target_end: str | None = None
    created_at: str
    created_timestamp: int
    effective_timestamp: int


def _serialize_hexagram(result: HexagramResult) -> dict:
    """将 HexagramResult 序列化为 JSON 友好格式"""
    return {
        "ben_gua": result.ben_gua,
        "hu_gua": result.hu_gua,
        "bian_gua": result.bian_gua,
        "dong_yao": result.dong_yao,
    }


def _format_initial_message(result: HexagramResult) -> str:
    """生成初始卦象展示文字"""
    ben = result.ben_gua
    name = ben.get("name", "未知卦")
    dong = result.dong_yao

    msg = f"起卦得「{name}」"
    if dong:
        msg += f"，动爻在{'、'.join(str(d) for d in dong)}"
    if result.bian_gua:
        msg += f"，之卦「{result.bian_gua.get('name', '')}」"
    if result.hu_gua:
        msg += f"，互卦「{result.hu_gua.get('name', '')}」"
    msg += "。"
    return msg


def _iso(d: date) -> str:
    return d.isoformat()


def _parse_iso_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


def _month_end(year: int, month: int) -> date:
    if month == 12:
        return date(year, 12, 31)
    return date(year, month + 1, 1) - timedelta(days=1)


def _infer_effective_window(method: str, params: dict, req: CastRequest) -> tuple[str, str | None, str | None]:
    """Infer the divination's effective date/window from explicit fields or question text."""
    explicit_start = _parse_iso_date(req.target_start)
    explicit_end = _parse_iso_date(req.target_end)
    explicit_date = _parse_iso_date(req.target_date)
    if explicit_start and explicit_end:
        target = explicit_date or explicit_start
        return _iso(target), _iso(explicit_start), _iso(explicit_end)
    if explicit_date:
        return _iso(explicit_date), _iso(explicit_start) if explicit_start else None, _iso(explicit_end) if explicit_end else None

    today = date.today()
    if method in {"bazi", "ziwei"}:
        birth = _birth_date_from_params(params)
        if birth:
            return _iso(birth), None, None

    text = str(params.get("question") or "")
    inferred = _infer_window_from_text(text, today)
    if inferred:
        target, start, end = inferred
        return _iso(target), _iso(start) if start else None, _iso(end) if end else None

    return _iso(today), None, None


def _birth_date_from_params(params: dict) -> date | None:
    try:
        return date(int(params.get("year")), int(params.get("month")), int(params.get("day")))
    except Exception:
        return None


def _infer_window_from_text(text: str, today: date) -> tuple[date, date | None, date | None] | None:
    if not text:
        return None

    iso_match = re.search(r"(20\d{2}|19\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})日?", text)
    if iso_match:
        try:
            d = date(int(iso_match.group(1)), int(iso_match.group(2)), int(iso_match.group(3)))
            return d, None, None
        except ValueError:
            pass

    md_match = re.search(r"(?<!\d)(\d{1,2})月(\d{1,2})[日号]?", text)
    if md_match:
        try:
            month = int(md_match.group(1))
            day = int(md_match.group(2))
            d = date(today.year, month, day)
            if d < today - timedelta(days=180):
                d = date(today.year + 1, month, day)
            return d, None, None
        except ValueError:
            pass

    relative_days = [
        ("大后天", 3),
        ("后天", 2),
        ("明天", 1),
        ("今天", 0),
        ("当天", 0),
        ("昨日", -1),
        ("昨天", -1),
        ("前天", -2),
    ]
    for keyword, offset in relative_days:
        if keyword in text:
            d = today + timedelta(days=offset)
            return d, None, None

    if "下周末" in text:
        start = today + timedelta(days=(12 - today.weekday()))
        end = start + timedelta(days=1)
        return start, start, end
    if "周末" in text:
        start = today + timedelta(days=(5 - today.weekday()) % 7)
        end = start + timedelta(days=1)
        return start, start, end
    if "下周" in text:
        start = today + timedelta(days=(7 - today.weekday()))
        end = start + timedelta(days=6)
        return start, start, end
    if "本周" in text or "这周" in text:
        start = today - timedelta(days=today.weekday())
        end = start + timedelta(days=6)
        return today, start, end

    if "下个月" in text or "下月" in text:
        year = today.year + (1 if today.month == 12 else 0)
        month = 1 if today.month == 12 else today.month + 1
        start = date(year, month, 1)
        return start, start, _month_end(year, month)
    if "这个月" in text or "本月" in text:
        start = date(today.year, today.month, 1)
        return today, start, _month_end(today.year, today.month)

    if "明年" in text:
        start = date(today.year + 1, 1, 1)
        return start, start, date(today.year + 1, 12, 31)
    if "今年" in text:
        return today, date(today.year, 1, 1), date(today.year, 12, 31)

    if "近期" in text or "最近几天" in text or "这几天" in text:
        start = today - timedelta(days=3)
        end = today + timedelta(days=3)
        return today, start, end

    return None


@router.post("/cast", response_model=CastResponse)
async def cast(req: CastRequest, authorization: str | None = Header(default=None)):
    """起卦"""
    params = req.params or {}
    user_id = resolve_user_id(authorization, req.user_id)

    if req.method == "liuyao":
        coin_vals = params.get("coin_values", [])
        if not coin_vals or len(coin_vals) != 6:
            coin_vals = [7, 7, 8, 8, 7, 8]  # 默认静卦
        ri_gan = str(params.get("ri_gan", "甲"))
        ri_zhi = str(params.get("ri_zhi", "子"))
        yue_zhi = str(params.get("yue_zhi", "子"))
        gender = "男" if params.get("gender", 1) == 1 else "女"
        question = str(params.get("question", ""))
        lon = float(params.get("lon", 120.0))

        # 通过日辰推卦（简化：随机起一卦）
        result = cast_liuyao(ri_gan, ri_zhi, coin_vals)
        gua_name = result.ben_gua["name"]
        hex_data = _serialize_liuyao(result)

        # 完整装卦
        full_result = zhuanggua_full(gua_name, coin_vals, ri_gan, ri_zhi, yue_zhi, gender, question, lon)
        hex_data["zhuanggua"] = full_result
        hex_data["ri_gan"] = ri_gan
        hex_data["ri_zhi"] = ri_zhi
        hex_data["yue_zhi"] = yue_zhi
        initial_msg = _format_liuyao_message(result)
        db_method = "liuyao"
    elif req.method == "lingqian":
        # 灵签占辞
        question = str(params.get("question", ""))
        qian_no = params.get("qian_no")
        if qian_no is not None:
            result = draw_by_number(max(1, min(64, int(qian_no)))) or draw_qian(question)
        else:
            result = draw_qian(question)
        hex_data = _serialize_lingqian(result)
        initial_msg = _format_lingqian_message(result)
        db_method = "lingqian"
    elif req.method == "bazi":
        year = int(params.get("year", 2000))
        month = int(params.get("month", 1))
        day = int(params.get("day", 1))
        hour = int(params.get("hour", 12))
        minute = int(params.get("minute", 0))
        lon = float(params.get("lon", 120.0))
        gender = "男" if params.get("gender", 1) == 1 else "女"
        result = calc_bazi(year, month, day, hour, gender, minute, lon)
        hex_data = result
        initial_msg = result["summary"]
        db_method = "bazi"
    elif req.method == "ziwei":
        year = int(params.get("year", 2000))
        month = int(params.get("month", 1))
        day = int(params.get("day", 1))
        hour = int(params.get("hour", 12))
        minute = int(params.get("minute", 0))
        lon = float(params.get("lon", 120.0))
        gender = "男" if params.get("gender", 1) == 1 else "女"
        result = calc_ziwei(year, month, day, hour, gender, minute, lon,
                           school=params.get("school", "zhongzhou"))
        hex_data = result
        initial_msg = result["summary"]
        db_method = "ziwei"
    elif req.method == "meihua":
        sub = req.sub_method
        has_frontend_nums = all(k in params for k in ("num1", "num2", "num3"))
        if sub == "number" or has_frontend_nums:
            n1 = params.get("num1", 1)
            n2 = params.get("num2", 2)
            n3 = params.get("num3", 3)
            result = cast_by_number(int(n1), int(n2), int(n3))
        elif sub == "time":
            result = cast_by_time()
        else:
            result = cast_by_random()
        hex_data = _serialize_hexagram(result)
        # 体用分析
        from divination.meihua import analyze_tiyong
        tiyong = analyze_tiyong(result.ben_gua, result.dong_yao)
        hex_data["tiyong"] = tiyong
        initial_msg = _format_initial_message(result)
        db_method = req.method
    else:
        result = cast_by_random()
        hex_data = _serialize_hexagram(result)
        initial_msg = _format_initial_message(result)
        db_method = "meihua"

    target_date, target_start, target_end = _infer_effective_window(db_method, params, req)
    created_at = datetime.utcnow()
    session_id = str(uuid.uuid4())

    # 保存到数据库
    db = get_db_session()
    try:
        # bazi/ziwei 去重：同一 method+target_date 只保留最新一条
        if db_method in ('bazi', 'ziwei') and target_date:
            existing = db.query(Session).filter(
                Session.user_id == user_id,
                Session.method == db_method,
                Session.target_date == target_date,
            ).all()
            for old in existing:
                db.delete(old)
            db.commit()

        db.add(Session(
            id=session_id,
            user_id=user_id,
            method=db_method,
            question=str(params.get("question", "")) or None,
            hexagram_json=json.dumps(hex_data, ensure_ascii=False),
            target_date=target_date,
            target_start=target_start,
            target_end=target_end,
            created_at=created_at,
        ))
        db.commit()
    except Exception as e:
        print(f"[DB] Failed to save session: {e}")

    return CastResponse(
        session_id=session_id,
        hexagram=hex_data,
        initial_message=initial_msg,
        target_date=target_date,
        target_start=target_start,
        target_end=target_end,
        created_at=created_at.isoformat(),
        created_timestamp=int(created_at.timestamp() * 1000),
        effective_timestamp=int(datetime.combine(_parse_iso_date(target_date) or date.today(), datetime.min.time()).timestamp() * 1000),
    )


def _serialize_liuyao(result: LiuyaoResult) -> dict:
    """序列化六爻结果"""
    return {
        "method": "liuyao",
        "ri_gan": result.ri_gan,
        "ri_zhi": result.ri_zhi,
        "moving_lines": result.moving_lines,
        "ben_gua": result.ben_gua,
        "bian_gua": result.bian_gua,
    }


def _format_liuyao_message(result: LiuyaoResult) -> str:
    """六爻初始消息"""
    ben_name = result.ben_gua["name"] if result.ben_gua else "未知卦"
    moving = result.moving_lines
    label = ["初", "二", "三", "四", "五", "上"]

    msg = f"六爻起卦得「{ben_name}」，属{result.ben_gua['palace']}宫{result.ben_gua['wx']}"
    if moving:
        m_str = "、".join(label[m-1] for m in moving)
        msg += f"。动爻：{m_str}爻"
        if result.bian_gua:
            msg += f"，之卦「{result.bian_gua['name']}」"
    else:
        msg += "。六爻安静，以本卦卦辞为断"
    msg += f"。日辰：{result.ri_gan}{result.ri_zhi}。"
    return msg


def _serialize_lingqian(result: dict) -> dict:
    """序列化灵签结果"""
    return {
        "method": "lingqian",
        **result,
    }


def _format_lingqian_message(result: dict) -> str:
    """灵签初始消息"""
    name = result.get("gua_name", "")
    yao = result.get("yao_line", "")
    msg = f"灵签得「{name}」"
    if yao:
        msg += f"，{yao}"
    msg += "。"
    return msg


# ════════════════════════════════════════════
#  地理编码代理 (Nominatim)
# ════════════════════════════════════════════

@router.get("/geocode")
async def geocode(q: str = Query(..., description="地名搜索关键词")):
    """通过 Nominatim 搜索地名，返回经纬度"""
    try:
        url = f"https://nominatim.openstreetmap.org/search?q={urllib.parse.quote(q)}&format=json&limit=5&accept-language=zh"
        req = urllib.request.Request(url, headers={"User-Agent": "XuanJian/2.0"})
        with urllib.request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read().decode())
            results = []
            for item in data:
                results.append({
                    "display_name": item.get("display_name", ""),
                    "lat": float(item.get("lat", 0)),
                    "lon": float(item.get("lon", 0)),
                })
            return {"ok": True, "results": results}
    except Exception as e:
        return {"ok": False, "error": str(e), "results": []}


@router.get("/reverse-geocode")
async def reverse_geocode(
    lat: float = Query(...),
    lon: float = Query(...),
):
    """根据经纬度反查地名"""
    try:
        url = f"https://nominatim.openstreetmap.org/reverse?lat={lat}&lon={lon}&format=json&accept-language=zh"
        req = urllib.request.Request(url, headers={"User-Agent": "XuanJian/2.0"})
        with urllib.request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read().decode())
            return {
                "ok": True,
                "display_name": data.get("display_name", ""),
                "name": data.get("name", ""),
                "lat": lat,
                "lon": lon,
            }
    except Exception as e:
        return {"ok": False, "error": str(e)}


@router.get("/xingyao")
async def get_xingyao():
    """返回紫微斗数星曜知识库"""
    import json
    from pathlib import Path
    kb_path = Path(__file__).parent.parent.parent / "knowledge_base" / "ziwei" / "xingyao.json"
    with open(kb_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    # 合并所有星曜为扁平字典
    all_stars = {}
    for cat in ["main_stars", "auxiliary_stars"]:
        if cat in data:
            all_stars.update(data[cat])
    if "phase2_stars" in data and "stars" in data["phase2_stars"]:
        all_stars.update(data["phase2_stars"]["stars"])
    return {"ok": True, "stars": all_stars}
