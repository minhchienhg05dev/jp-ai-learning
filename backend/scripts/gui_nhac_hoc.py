"""Gửi nhắc học một lần (dùng với cron nếu chạy nhiều tiến trình backend và đặt REMINDER_LOOP=false).

Ví dụ cron mỗi 5 phút:  */5 * * * *  cd /duong-dan/backend && .venv/bin/python scripts/gui_nhac_hoc.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.modules.notify.service import run_reminders  # noqa: E402

if __name__ == "__main__":
    print(run_reminders())
