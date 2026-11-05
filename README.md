# Ekigo 駅語 - Website Tự Học Tiếng Nhật Tích Hợp AI

> Mỗi ga một bước tiếng Nhật. Bộ nhận diện (logo, màu, chữ, giọng văn): trang `/thuong-hieu`, tên và màu khai báo ở `frontend/src/brand.js`.

Website tự học tiếng Nhật theo lộ trình JLPT N5 - N1, không có giáo viên: nội dung chuẩn do nhóm biên soạn và kiểm duyệt, cộng các tính năng AI (xếp lộ trình cá nhân, luyện hội thoại, chấm phát âm, giải thích lỗi sai, Kanji viết tay, ôn tập ngắt quãng).

- **Nhóm:** Long (nhóm trưởng), Chiến, Sơn
- **Tài liệu yêu cầu:** [`docs/Bao_cao_phan_tich_yeu_cau.docx`](docs/Bao_cao_phan_tich_yeu_cau.docx). Đặc tả use case ở Chương 6, sơ đồ ở Chương 7, mã PlantUML ở [`docs/plantuml/`](docs/plantuml/)
- **Nguồn dữ liệu luyện tập:** xem [`frontend/public/data/README.md`](frontend/public/data/README.md) và trang `/nguon-du-lieu`

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Frontend | React 19 + Vite, React Router, Tailwind CSS 4, Motion (hiệu ứng), WanaKana (romaji sang kana) |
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
cp .env.example .env             # điền key Supabase của nhóm (gửi riêng, không đưa lên GitHub)
uvicorn app.main:app --reload
```

Mở http://localhost:8000/docs để xem và thử API. http://localhost:8000/api/health phải trả `"supabase_configured": true`.

Chạy test: `pytest`.

### 2. Frontend

```bash
cd frontend
npm ci                           # cài đúng phiên bản trong package-lock.json
cp .env.example .env
npm run dev
```

Mở http://localhost:5173.

### 3. Database (làm một lần)

Supabase > SQL Editor > dán toàn bộ [`backend/db/schema.sql`](backend/db/schema.sql) > Run. Dữ liệu mẫu nằm ở [`backend/db/seed/`](backend/db/seed/).

## Chức năng chính

- **Lộ trình JLPT:** mỗi cấp là một tuyến tàu, mỗi bài là một ga. Học từ vựng, Kanji, ngữ pháp, làm bài kiểm tra; đúng từ 80% thì mở bài sau.
- **Kiểm tra và sổ tay lỗi sai:** chấm ở backend, giải thích từng phương án, AI giải thích lỗi sai (có hạn mức và dự phòng).
- **Luyện tập (`/luyen-tap`):** Kana (208 chữ), Kanji N5 - N3 (617 chữ, có âm Hán Việt), từ vựng N5 - N3 (3.053 từ, nghĩa tiếng Việt). Năm chế độ: chọn đáp án, chọn ngược, gõ đáp án, gõ ngược, nghe và chọn. Có thử thách 60 giây, chuỗi đúng liên tiếp, chuỗi ngày học, 24 thành tích. Tiến độ luyện tập lưu ở trình duyệt theo tài khoản (khách dùng chung một ngăn).
- **Tiến độ (`/tien-do`):** lịch hoạt động, bảng Kana tô theo mức thuộc, Kanji và từ vựng theo cấp, thành tích.
- **Giao diện:** 8 theme (Ga đêm, Sân ga ban ngày, Shinkansen, Sakura, Matcha, Núi Phú Sĩ, Ginza, Đêm Shibuya), 4 font chữ Nhật, bật tắt âm thanh và hiệu ứng.
- **Quản trị nội dung:** soạn bài, ngân hàng câu hỏi, kiểm duyệt bốn mắt, xuất bản.

## Cấu trúc thư mục

```
backend/
  app/
    core/          cấu hình, kết nối Supabase, xác thực và phân quyền (security.py)
    modules/       mỗi chức năng một thư mục: router.py (+ schemas.py, service.py)
  db/
    schema.sql     schema Supabase
    migrations/    thay đổi schema sau khi đã chạy
    seed/          dữ liệu bài học mẫu (JSON)
  scripts/         script hỗ trợ (nạp dữ liệu mẫu...)
  tests/
frontend/
  public/data/     dữ liệu Kanji, từ vựng N5 - N3 cho khu luyện tập
  src/
    features/      mỗi chức năng một thư mục: các trang + routes.jsx
      practice/    khu luyện tập: dữ liệu Kana, bộ máy câu hỏi, tiến độ, thành tích
    auth/          trạng thái đăng nhập, chặn trang theo quyền
    components/    khung trang, trang chủ, bảng giờ tàu, ngăn tuỳ chỉnh giao diện
    lib/           gọi API backend, tuỳ chọn giao diện, âm thanh, pháo giấy
docs/              báo cáo phân tích yêu cầu, mã PlantUML
```

## Module và use case

Mỗi module có cùng tên ở `backend/app/modules/` và `frontend/src/features/`.

| Module | Use case |
|---|---|
| `catalog`, `admin_content`, `exam`, `admin_ai` | UC01, UC11, UC13, UC23 - UC27, UC29 |
| `auth`, `learning`, `quiz`, `ai`, `srs` | UC03, UC04, UC07 - UC10, UC12, UC16 - UC22 |
| `password`, `profile`, `feedback`, `progress`, `guest_test`, `admin_users` | UC02, UC05, UC06, UC14, UC15, UC28, UC30, UC31 |
| `practice` (chỉ frontend) | Luyện Kana, Kanji, từ vựng; tiến độ và thành tích (một phần UC14) |

Trang chưa làm hiện thông báo "đang xây dựng" kèm mã use case. Mỗi module backend chưa làm có endpoint giữ chỗ `GET /api/<module>/_status`, xoá khi có endpoint thật.

Quy tắc làm việc chung: xem [`CONTRIBUTING.md`](CONTRIBUTING.md).
