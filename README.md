# Website Tự Học Tiếng Nhật Tích Hợp AI

Website tự học tiếng Nhật theo lộ trình JLPT N5 - N1, không có giáo viên: nội dung chuẩn do nhóm biên soạn và kiểm duyệt, cộng các tính năng AI (xếp lộ trình cá nhân, luyện hội thoại, chấm phát âm, giải thích lỗi sai, Kanji viết tay, ôn tập ngắt quãng).

- **Nhóm:** Long (nhóm trưởng), Chiến, Sơn
- **Tài liệu yêu cầu:** [`docs/Bao_cao_phan_tich_yeu_cau.docx`](docs/Bao_cao_phan_tich_yeu_cau.docx). Đặc tả use case ở Chương 6, sơ đồ ở Chương 7, mã PlantUML ở [`docs/plantuml/`](docs/plantuml/)
- **Phân công và tiến độ:** trang Notion "Kế hoạch dự án Website Tự Học Tiếng Nhật AI" (xin Chiến quyền xem)

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Frontend | React 19 + Vite, React Router, Tailwind CSS 4 |
| Backend | FastAPI (Python 3.11+) |
| Database, đăng nhập | Supabase (Postgres + Supabase Auth) |
| AI | Gọi qua `backend/app/modules/ai`, nhà cung cấp cấu hình bằng biến môi trường |

Frontend **chỉ gọi API backend**, không gọi thẳng Supabase. Backend là nơi duy nhất giữ key Supabase và key AI.

## Chạy trên máy

Cần Python 3.11 trở lên, Node 20 trở lên.

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # điền key Supabase Chiến gửi trong nhóm chat
uvicorn app.main:app --reload
```

Mở http://localhost:8000/docs để xem và thử API. http://localhost:8000/api/health phải trả `"supabase_configured": true`.

Chạy test: `pytest`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Mở http://localhost:5173.

### 3. Database (chỉ Chiến làm, một lần)

Supabase > SQL Editor > dán toàn bộ [`backend/db/schema.sql`](backend/db/schema.sql) > Run. Dữ liệu mẫu nằm ở [`backend/db/seed/`](backend/db/seed/).

## Cấu trúc thư mục

```
backend/
  app/
    core/          cấu hình, kết nối Supabase (Long); xác thực và phân quyền security.py (Chiến)
    modules/       mỗi chức năng một thư mục: router.py (+ schemas.py, service.py)
  db/
    schema.sql     schema Supabase (Chiến)
    migrations/    thay đổi schema sau khi đã chạy (Chiến)
    seed/          dữ liệu mẫu JSON (Sơn soạn, Chiến nạp)
  scripts/         script hỗ trợ (nạp dữ liệu mẫu...)
  tests/
frontend/
  src/
    features/      mỗi chức năng một thư mục: các trang + routes.jsx
    auth/          trạng thái đăng nhập, chặn trang theo quyền (Chiến)
    components/    khung trang dùng chung (Long)
    lib/api.js     gọi API backend (Long)
docs/              báo cáo phân tích yêu cầu, mã PlantUML
```

## Ai làm module nào

Mỗi module có cùng tên ở `backend/app/modules/` và `frontend/src/features/`. Ai làm backend chức năng nào thì làm luôn frontend chức năng đó.

| Module | Người | Use case |
|---|---|---|
| `catalog`, `admin_content`, `exam`, `admin_ai` | Long | UC01, UC11, UC13, UC23 - UC27, UC29 |
| `auth`, `learning`, `quiz`, `ai`, `srs` | Chiến | UC03, UC04, UC07 - UC10, UC12, UC16 - UC22 |
| `password`, `profile`, `feedback`, `progress`, `guest_test`, `admin_users` | Sơn | UC02, UC05, UC06, UC14, UC15, UC28, UC30, UC31 |

Mỗi trang chưa làm hiện chữ "Chưa làm" kèm mã use case và người phụ trách. Mỗi module backend có sẵn endpoint giữ chỗ `GET /api/<module>/_status`, xoá khi có endpoint thật.

Quy tắc làm việc chung: xem [`CONTRIBUTING.md`](CONTRIBUTING.md).
