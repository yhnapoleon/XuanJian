"""玄鉴 - AI占卜软件后端入口"""
import sys
from pathlib import Path

# 把 backend 目录加入 sys.path
sys.path.insert(0, str(Path(__file__).parent))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api import auth, chat, divination, history
from db.session import init_db
from core.config import load_config

app = FastAPI(
    title="玄鉴",
    description="AI-powered I Ching divination assistant",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(divination.router, prefix="/api/divination", tags=["占卜"])
app.include_router(chat.router, prefix="/api/chat", tags=["对话"])
app.include_router(history.router, prefix="/api/history", tags=["历史"])
app.include_router(auth.router, prefix="/api/auth", tags=["账户"])


@app.on_event("startup")
async def startup():
    init_db()
    cfg = load_config()
    host = cfg.server.host
    port = cfg.server.port
    print(f"[XuanJian] Backend started on http://{host}:{port}")


@app.get("/api/health")
async def health():
    return {"status": "ok", "name": "玄鉴"}
