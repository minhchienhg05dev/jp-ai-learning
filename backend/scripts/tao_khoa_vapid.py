"""Tạo cặp khoá VAPID cho thông báo nhắc học (Web Push) và ghi thẳng vào backend/.env.

Chạy một lần:  cd backend && python scripts/tao_khoa_vapid.py
- Nếu .env đã có VAPID_PRIVATE_KEY thì không ghi đè (thêm --ghi-de để tạo khoá mới; mọi đăng ký nhận thông báo cũ sẽ hết hiệu lực).
- Khoá bí mật chỉ nằm trong .env, không in ra màn hình, không commit lên GitHub.
"""
import re
import sys
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid01
from py_vapid.utils import b64urlencode

ENV = Path(__file__).resolve().parent.parent / ".env"


def main() -> None:
    text = ENV.read_text(encoding="utf-8") if ENV.exists() else ""
    has = re.search(r"^VAPID_PRIVATE_KEY=\S+", text, re.M)
    if has and "--ghi-de" not in sys.argv:
        print("backend/.env đã có khoá VAPID, giữ nguyên. Muốn tạo khoá mới thì chạy lại với --ghi-de.")
        return
    v = Vapid01()
    v.generate_keys()
    pub = b64urlencode(v.public_key.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint))
    priv = b64urlencode(v.private_key.private_numbers().private_value.to_bytes(32, "big"))
    for name, value in (("VAPID_PUBLIC_KEY", pub), ("VAPID_PRIVATE_KEY", priv)):
        if re.search(rf"^{name}=.*$", text, re.M):
            text = re.sub(rf"^{name}=.*$", f"{name}={value}", text, flags=re.M)
        else:
            text = text.rstrip("\n") + f"\n{name}={value}\n"
    if not re.search(r"^VAPID_SUBJECT=", text, re.M):
        text = text.rstrip("\n") + "\nVAPID_SUBJECT=mailto:admin@ekigo.vn\n"
    ENV.write_text(text, encoding="utf-8")
    print("Đã ghi VAPID_PUBLIC_KEY và VAPID_PRIVATE_KEY vào backend/.env. Khởi động lại backend để bật nhắc học.")


if __name__ == "__main__":
    main()
