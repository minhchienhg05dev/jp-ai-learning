"""Thông báo nhắc học (Web Push). Nghiệp vụ ở service.py."""
import asyncio
from contextlib import asynccontextmanager, suppress

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.security import CurrentUser, get_current_user
from app.modules.notify import service



@asynccontextmanager
async def _lifespan(_app):
    """Khi backend chạy: bật vòng gửi nhắc học mỗi 5 phút (chỉ khi đã có khoá VAPID)."""
    task = asyncio.create_task(service.reminder_loop()) if settings.push_configured and settings.reminder_loop else None
    yield
    if task:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


router = APIRouter(prefix="/notify", tags=["notify"], lifespan=_lifespan)


class Keys(BaseModel):
    p256dh: str = Field(max_length=200)
    auth: str = Field(max_length=100)


class SubscriptionIn(BaseModel):
    endpoint: str = Field(max_length=1000)
    keys: Keys


class EndpointIn(BaseModel):
    endpoint: str = Field(max_length=1000)


@router.get("/config", summary="Máy chủ đã bật thông báo chưa, khoá công khai để trình duyệt đăng ký")
def config():
    return service.config()


@router.get("/me", summary="Số máy của tôi đang nhận thông báo")
def me(user: CurrentUser = Depends(get_current_user)):
    return {**service.config(), "devices": service.devices(user.id)}


@router.post("/subscribe", summary="Bật nhận thông báo nhắc học trên máy này")
def subscribe(body: SubscriptionIn, request: Request, user: CurrentUser = Depends(get_current_user)):
    return service.subscribe(user.id, body.model_dump(), request.headers.get("user-agent", ""))


@router.post("/unsubscribe", summary="Tắt nhận thông báo trên máy này")
def unsubscribe(body: EndpointIn, user: CurrentUser = Depends(get_current_user)):
    return service.unsubscribe(user.id, body.endpoint)


@router.post("/test", summary="Gửi thử một thông báo tới các máy của tôi")
def test(user: CurrentUser = Depends(get_current_user)):
    return service.send_test(user.id)
