"""Kết nối Supabase. Chỉ backend được nói chuyện với Supabase; frontend luôn gọi qua API.

Phụ trách: Long (nhóm trưởng).

- get_admin_client(): dùng service role key, bỏ qua RLS. Dùng cho mọi truy vấn dữ liệu ở server.
- get_auth_client(): dùng anon key, chỉ để gọi Supabase Auth (đăng ký, đăng nhập, quên mật khẩu).
"""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import httpx
from fastapi import HTTPException, status
from supabase import Client, create_client
from supabase.lib.client_options import SyncClientOptions

from app.core.config import settings


def _require_config() -> None:
    if not settings.supabase_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Backend chưa cấu hình Supabase: điền SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY trong backend/.env",
        )


@lru_cache
def get_admin_client() -> Client:
    _require_config()
    # Client này dùng chung cho mọi luồng (threadpool của FastAPI và parallel() bên dưới). Mặc định thư viện
    # chạy HTTP/2 trên một kết nối duy nhất; nhiều luồng gửi cùng lúc trên Windows làm hỏng kết nối đó
    # (WinError 10035, ConnectionTerminated) và API trả 500. Dùng HTTP/1.1 với nhóm kết nối: mỗi truy vấn
    # đang chạy giữ một kết nối riêng. keepalive_expiry ngắn để không dùng lại kết nối Supabase đã đóng vì để lâu.
    http = httpx.Client(
        http2=False,
        timeout=httpx.Timeout(30, connect=10),
        follow_redirects=True,
        limits=httpx.Limits(max_connections=64, max_keepalive_connections=32, keepalive_expiry=30),
    )
    return create_client(
        settings.supabase_url,
        settings.supabase_service_role_key,
        options=SyncClientOptions(httpx_client=http),
    )


def get_auth_client() -> Client:
    """Tạo client mới mỗi lần để phiên đăng nhập của người này không dính sang người khác."""
    _require_config()
    return create_client(settings.supabase_url, settings.supabase_anon_key or settings.supabase_service_role_key)


# Mỗi truy vấn Supabase là một lượt đi mạng (vài trăm ms). Các truy vấn không phụ thuộc nhau thì gửi cùng lúc.
_pool = ThreadPoolExecutor(max_workers=16, thread_name_prefix="supabase")


def parallel(*fns):
    """Chạy các hàm cùng lúc, trả kết quả theo đúng thứ tự. Hàm nào lỗi thì ném lại lỗi đó."""
    futures = [_pool.submit(fn) for fn in fns]
    return [f.result() for f in futures]


def run_async(fn):
    """Gửi một truy vấn chạy nền, lấy kết quả sau bằng .result(). Không gọi parallel/run_async lồng bên trong fn."""
    return _pool.submit(fn)
