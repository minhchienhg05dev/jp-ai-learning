"""Điểm vào của backend FastAPI.

Chạy: cd backend && uvicorn app.main:app --reload
Tài liệu API tự sinh: http://localhost:8000/docs

Phụ trách: Long (nhóm trưởng). Mỗi người thêm endpoint trong thư mục module của mình,
không cần sửa file này; thêm module mới thì nhắn Long.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.modules import ROUTERS

app = FastAPI(
    title="Website Tự Học Tiếng Nhật Tích Hợp AI - API",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["system"])
def health() -> dict:
    return {
        "status": "ok",
        "env": settings.app_env,
        "supabase_configured": settings.supabase_configured,
        "ai_configured": settings.ai_configured,
    }


for router in ROUTERS:
    app.include_router(router, prefix="/api")
