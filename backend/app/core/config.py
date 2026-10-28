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
    cors_origins: str = "http://localhost:5173"

    # AI Engine (Chiến chọn nhà cung cấp; để trống thì các tính năng AI chạy chế độ dự phòng)
    ai_provider: str = ""
    ai_api_key: str = ""
    ai_model: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)

    @property
    def ai_configured(self) -> bool:
        return bool(self.ai_provider and self.ai_api_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
