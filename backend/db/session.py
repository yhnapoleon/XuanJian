"""数据库会话管理"""
from pathlib import Path
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session as OrmSession, sessionmaker
from core.config import get_config
from db.models import Base

_engine = None
_SessionLocal = None


def init_db():
    global _engine, _SessionLocal
    config = get_config()
    db_dir = Path(config.db.path).parent
    db_dir.mkdir(parents=True, exist_ok=True)

    _engine = create_engine(
        f"sqlite:///{config.db.path}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(_engine)
    _ensure_session_columns()
    _SessionLocal = sessionmaker(bind=_engine)


def _ensure_session_columns():
    """Small SQLite migration layer for columns added after first launch."""
    inspector = inspect(_engine)
    if "sessions" not in inspector.get_table_names():
        return

    existing = {col["name"] for col in inspector.get_columns("sessions")}
    wanted = {
        "user_id": "TEXT DEFAULT 'default'",
        "target_start": "TEXT",
        "target_end": "TEXT",
    }
    with _engine.begin() as conn:
        for name, column_type in wanted.items():
            if name not in existing:
                conn.execute(text(f"ALTER TABLE sessions ADD COLUMN {name} {column_type}"))


def get_db() -> OrmSession:
    if _SessionLocal is None:
        init_db()
    db = _SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_session() -> OrmSession:
    """直接获取 session（非 context manager）"""
    if _SessionLocal is None:
        init_db()
    return _SessionLocal()
