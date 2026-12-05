"""Cấu hình đọc từ biến môi trường / file backend/.env.

Phụ trách: Long (nhóm trưởng). Thêm biến mới thì thêm cả vào backend/.env.example.
"""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "dev"

    # Supabase: lấy ở Project Settings > API. KHÔNG commit giá trị thật lên GitHub.
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    # Danh sách origin frontend được gọi API, cách nhau bằng dấu phẩy
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # AI Engine (Chiến chọn nhà cung cấp; để trống thì các tính năng AI chạy chế độ dự phòng)
    ai_provider: str = ""
    ai_api_key: str = ""
    ai_model: str = ""

    # Thông báo nhắc học (Web Push). Tạo cặp khoá bằng: python scripts/tao_khoa_vapid.py
    # Để trống thì nhắc học qua thông báo tắt, mọi thứ khác vẫn chạy.
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:admin@ekigo.vn"
    reminder_loop: bool = True  # máy chủ tự kiểm tra và gửi nhắc học mỗi 5 phút

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)

    @property
    def push_configured(self) -> bool:
        return bool(self.vapid_public_key and self.vapid_private_key)

    @property
    def ai_configured(self) -> bool:
        return bool(self.ai_provider and self.ai_api_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
