"""Dữ liệu vào/ra của module auth (UC03, UC04)."""
from pydantic import BaseModel, Field

# Kiểm tra dạng email đơn giản (Supabase Auth kiểm tra kỹ hơn khi đăng ký)
EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class RegisterIn(BaseModel):
    email: str = Field(pattern=EMAIL_PATTERN, max_length=254)
    password: str
    display_name: str = Field(min_length=2, max_length=50)
    accept_terms: bool


class LoginIn(BaseModel):
    email: str = Field(pattern=EMAIL_PATTERN, max_length=254)
    password: str


class RefreshIn(BaseModel):
    refresh_token: str


class OAuthCompleteIn(BaseModel):
    """Token Supabase trả về trên URL sau khi đăng nhập Google (phần sau dấu #)."""
    access_token: str
    refresh_token: str
    expires_in: int = 3600


class OAuthUrlOut(BaseModel):
    url: str


class MeOut(BaseModel):
    id: str
    email: str | None = None
    display_name: str | None = None
    role: str
    jlpt_goal: str | None = None
    avatar_url: str | None = None


class SessionOut(BaseModel):
    access_token: str
    refresh_token: str
    expires_in: int
    user: MeOut


class RegisterOut(BaseModel):
    message: str
    need_email_confirm: bool          # true khi Supabase bật xác nhận email
    session: SessionOut | None = None  # có khi đăng ký xong được đăng nhập luôn
