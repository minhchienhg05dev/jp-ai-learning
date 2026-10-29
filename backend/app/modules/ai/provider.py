"""Gọi nhà cung cấp AI. Mọi tính năng AI đi qua đây, không gọi thẳng API nhà cung cấp ở nơi khác.

Cấu hình trong backend/.env:
    AI_PROVIDER=anthropic | openai | gemini
    AI_API_KEY=...            (key chỉ nằm ở backend, không bao giờ gửi xuống trình duyệt)
    AI_MODEL=...              (để trống thì dùng model mặc định bên dưới)
Để trống AI_PROVIDER/AI_API_KEY thì ask() báo AIUnavailable và tính năng chạy chế độ dự phòng.
"""
import httpx

from app.core.config import settings

DEFAULT_MODELS = {
    "anthropic": "claude-haiku-4-5",
    "openai": "gpt-4o-mini",
    "gemini": "gemini-2.0-flash",
}
TIMEOUT_SECONDS = 20


class AIUnavailable(Exception):
    """AI chưa cấu hình, hết thời gian chờ hoặc nhà cung cấp báo lỗi."""


def ask(system: str, prompt: str, max_tokens: int = 500) -> str:
    provider = settings.ai_provider.strip().lower()
    if not settings.ai_configured:
        raise AIUnavailable("Chưa cấu hình AI")
    model = settings.ai_model or DEFAULT_MODELS.get(provider, "")
    try:
        if provider == "anthropic":
            r = httpx.post(
                "https://api.anthropic.com/v1/messages",
                headers={"x-api-key": settings.ai_api_key, "anthropic-version": "2023-06-01"},
                json={
                    "model": model,
                    "max_tokens": max_tokens,
                    "system": system,
                    "messages": [{"role": "user", "content": prompt}],
                },
                timeout=TIMEOUT_SECONDS,
            )
            r.raise_for_status()
            return "".join(b.get("text", "") for b in r.json()["content"]).strip()
        if provider == "openai":
            r = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.ai_api_key}"},
                json={
                    "model": model,
                    "max_tokens": max_tokens,
                    "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
                },
                timeout=TIMEOUT_SECONDS,
            )
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"].strip()
        if provider == "gemini":
            r = httpx.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                headers={"x-goog-api-key": settings.ai_api_key},
                json={
                    "systemInstruction": {"parts": [{"text": system}]},
                    "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                    "generationConfig": {"maxOutputTokens": max_tokens},
                },
                timeout=TIMEOUT_SECONDS,
            )
            r.raise_for_status()
            return "".join(p.get("text", "") for p in r.json()["candidates"][0]["content"]["parts"]).strip()
    except (httpx.HTTPError, KeyError, IndexError) as exc:
        raise AIUnavailable(f"Gọi AI thất bại: {exc.__class__.__name__}") from exc
    raise AIUnavailable(f"Không hỗ trợ AI_PROVIDER={provider}")
