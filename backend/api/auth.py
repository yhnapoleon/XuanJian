"""本地账户与 API 配置"""
from __future__ import annotations

import hashlib
import secrets
import uuid
from dataclasses import dataclass
from fastapi import APIRouter, Header, Query
from pydantic import BaseModel

from core.config import get_config
from db.models import AuthSession, UserAccount
from db.session import get_session as get_db_session

router = APIRouter()


class AuthRequest(BaseModel):
    username: str
    password: str


class ApiConfigRequest(BaseModel):
    base_url: str | None = None
    api_key: str | None = None
    model: str | None = None


@dataclass
class UserApiConfig:
    base_url: str
    api_key: str
    model: str


def _hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${digest.hex()}"


def _verify_password(password: str, encoded: str) -> bool:
    try:
        scheme, salt, digest = encoded.split("$", 2)
    except ValueError:
        return False
    if scheme != "pbkdf2_sha256":
        return False
    return secrets.compare_digest(_hash_password(password, salt), encoded)


def _public_user(user: UserAccount) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "api_configured": bool(user.api_key),
        "api_base_url": user.api_base_url or get_config().api.base_url,
        "api_model": user.api_model or get_config().api.model,
    }


def _make_session(db, user: UserAccount) -> str:
    token = secrets.token_urlsafe(32)
    db.add(AuthSession(token=token, user_id=user.id))
    db.commit()
    return token


def _token_from_header(authorization: str | None) -> str | None:
    if not authorization:
        return None
    prefix = "Bearer "
    if authorization.startswith(prefix):
        return authorization[len(prefix):].strip()
    return None


def get_user_from_token(token: str | None) -> UserAccount | None:
    if not token:
        return None
    db = get_db_session()
    try:
        session = db.query(AuthSession).filter_by(token=token).first()
        if not session:
            return None
        user = db.query(UserAccount).filter_by(id=session.user_id).first()
        if not user:
            return None
        db.expunge(user)
        return user
    finally:
        db.close()


def resolve_user_id(authorization: str | None = None, fallback_user_id: str | None = None) -> str:
    user = get_user_from_token(_token_from_header(authorization))
    if user:
        return user.id
    return fallback_user_id or "default"


def get_user_api_config(user_id: str | None) -> UserApiConfig:
    default = get_config().api
    db = get_db_session()
    try:
        user = db.query(UserAccount).filter_by(id=user_id or "").first()
        return UserApiConfig(
            base_url=(user.api_base_url if user and user.api_base_url else default.base_url),
            api_key=(user.api_key if user and user.api_key else default.api_key),
            model=(user.api_model if user and user.api_model else default.model),
        )
    finally:
        db.close()


@router.post("/register")
async def register(req: AuthRequest):
    username = req.username.strip()
    if len(username) < 2:
        return {"ok": False, "error": "用户名至少需要 2 个字符"}
    if len(req.password) < 6:
        return {"ok": False, "error": "密码至少需要 6 位"}

    db = get_db_session()
    try:
        if db.query(UserAccount).filter_by(username=username).first():
            return {"ok": False, "error": "用户名已存在"}
        user = UserAccount(
            id=str(uuid.uuid4()),
            username=username,
            password_hash=_hash_password(req.password),
        )
        db.add(user)
        db.flush()
        token = _make_session(db, user)
        return {"ok": True, "token": token, "user": _public_user(user)}
    except Exception as e:
        db.rollback()
        return {"ok": False, "error": str(e)}
    finally:
        db.close()


@router.post("/login")
async def login(req: AuthRequest):
    db = get_db_session()
    try:
        user = db.query(UserAccount).filter_by(username=req.username.strip()).first()
        if not user or not _verify_password(req.password, user.password_hash):
            return {"ok": False, "error": "用户名或密码不正确"}
        token = _make_session(db, user)
        return {"ok": True, "token": token, "user": _public_user(user)}
    finally:
        db.close()


@router.post("/logout")
async def logout(authorization: str | None = Header(default=None)):
    token = _token_from_header(authorization)
    if not token:
        return {"ok": True}
    db = get_db_session()
    try:
        db.query(AuthSession).filter_by(token=token).delete()
        db.commit()
        return {"ok": True}
    finally:
        db.close()


@router.get("/me")
async def me(authorization: str | None = Header(default=None)):
    user = get_user_from_token(_token_from_header(authorization))
    if not user:
        return {"ok": False, "user": None}
    return {"ok": True, "user": _public_user(user)}


@router.get("/api-config")
async def get_api_config(
    authorization: str | None = Header(default=None),
    user_id: str | None = Query(default=None),
):
    resolved_user_id = resolve_user_id(authorization, user_id)
    cfg = get_user_api_config(resolved_user_id)
    return {
        "ok": True,
        "config": {
            "base_url": cfg.base_url,
            "model": cfg.model,
            "api_key_set": bool(cfg.api_key),
        },
    }


@router.post("/api-config")
async def save_api_config(
    req: ApiConfigRequest,
    authorization: str | None = Header(default=None),
    user_id: str | None = Query(default=None),
):
    resolved_user_id = resolve_user_id(authorization, user_id)
    db = get_db_session()
    try:
        user = db.query(UserAccount).filter_by(id=resolved_user_id).first()
        if not user:
            return {"ok": False, "error": "请先登录或创建账户"}
        if req.base_url is not None:
            user.api_base_url = req.base_url.strip() or None
        if req.api_key is not None:
            user.api_key = req.api_key.strip() or None
        if req.model is not None:
            user.api_model = req.model.strip() or None
        db.commit()
        db.refresh(user)
        return {"ok": True, "user": _public_user(user)}
    finally:
        db.close()
