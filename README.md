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

1. Supabase > SQL Editor > dán toàn bộ [`backend/db/schema.sql`](backend/db/schema.sql) > Run.
2. Chạy lần lượt các file trong [`backend/db/migrations/`](backend/db/migrations/) theo số thứ tự, từ `001_...` đến `004_...`. Mỗi file chạy lại nhiều lần cũng không lỗi.
3. Nạp 25 bài N5: `cd backend && python -m scripts.import_seed --review` (nạp dạng chờ duyệt; bỏ `--review` để xuất bản ngay). Dữ liệu nằm ở [`backend/db/seed/`](backend/db/seed/).
   Sau đó chạy `005_chu_cai_kana.sql`: thêm chặng chữ cái (10 bài Hiragana, Katakana) lên đầu lộ trình N5. Database đã có sẵn bài N5 thì chỉ cần chạy file này.
4. Nhắc học qua thông báo (tuỳ chọn): `cd backend && python scripts/tao_khoa_vapid.py` tự tạo cặp khoá VAPID và ghi vào `backend/.env`, rồi khởi động lại backend. Backend tự gửi nhắc mỗi 5 phút theo giờ học viên chọn (chạy nhiều tiến trình thì đặt `REMINDER_LOOP=false` và dùng cron với `scripts/gui_nhac_hoc.py`).
5. Tài khoản quản trị đầu tiên: đăng ký bình thường, rồi trong Supabase > Table Editor > `profiles` đổi `role` thành `superadmin`. Từ đó đổi vai trò người khác ngay trên trang Quản trị > Người dùng.

## Deploy

Deploy miễn phí lên Render bằng `render.yaml`: xem hướng dẫn từng bước ở [`DEPLOY.md`](DEPLOY.md).

## Chức năng chính

- **Lộ trình JLPT:** mỗi cấp là một tuyến tàu, mỗi bài là một ga. Học từ vựng, Kanji, ngữ pháp, làm bài kiểm tra; đúng từ 80% thì mở bài sau.
- **Kiểm tra và sổ tay lỗi sai:** chấm ở backend, giải thích từng phương án, AI giải thích lỗi sai (có hạn mức và dự phòng).
- **Luyện tập (`/luyen-tap`):** Kana (208 chữ), Kanji N5 - N3 (617 chữ, có âm Hán Việt), từ vựng N5 - N3 (3.053 từ, nghĩa tiếng Việt). Năm chế độ: chọn đáp án, chọn ngược, gõ đáp án, gõ ngược, nghe và chọn. Có thử thách 60 giây, chuỗi đúng liên tiếp, chuỗi ngày học, 24 thành tích. Tiến độ luyện tập lưu ở trình duyệt theo tài khoản (khách dùng chung một ngăn).
- **Tiến độ (`/tien-do`):** lịch hoạt động, bảng Kana tô theo mức thuộc, Kanji và từ vựng theo cấp, thành tích.
- **Giao diện:** 8 theme (Ga đêm, Sân ga ban ngày, Shinkansen, Sakura, Matcha, Núi Phú Sĩ, Ginza, Đêm Shibuya), 4 font chữ Nhật, bật tắt âm thanh và hiệu ứng.
- **Ôn tập hôm nay (`/on-tap`):** lặp lại ngắt quãng theo độ nhớ, xen câu trong sổ tay lỗi sai; câu sai được gỡ khi đúng 2 lần ở 2 phiên khác nhau. Từ lưu trong sổ từ và câu nghe chép chưa đúng hết tự vào lịch ôn (thẻ "nghe câu": nghe, hiểu nghĩa rồi lật xem).
- **Ứng dụng trên máy (PWA):** cài Ekigo ra màn hình chính (Chrome, Edge, Android; iPhone dùng Safari > Thêm vào Màn hình chính), mở được truyện đọc, từ điển khi mạng yếu. Nhắc học mỗi ngày qua thông báo vào giờ học viên chọn trong Hồ sơ, kèm số mục cần ôn; hôm nay học xong thì không làm phiền.
- **Test năng lực và thi thử:** test thích ứng cho khách (`/test-thu`) và test đầu vào để bỏ qua bài đã vững; thi thử JLPT có đồng hồ theo máy chủ, tự lưu, F5 không mất bài; luyện Nghe - Đọc.
- **AI Kaiwa (`/ai/kaiwa`):** 5 tình huống N5, nói bằng micro hoặc gõ romaji, nhận xét từng lượt, bảng điểm 5 tiêu chí. Không có khoá AI thì chạy theo kịch bản mẫu.
- **Truyện đọc theo cấp (`/doc`):** 8 truyện ngắn N5 - N4, chạm vào từ để tra nghĩa (cả dạng đã chia như 食べました), bật tắt furigana và bản dịch, nghe từng câu hoặc cả bài, câu hỏi đọc hiểu cuối bài; điểm cao nhất lưu theo tài khoản.
- **Từ điển Nhật - Việt và sổ từ (`/tu-dien`):** tra theo chữ, kana, romaji, nghĩa tiếng Việt (có hoặc không dấu), âm Hán Việt; câu ví dụ lấy từ truyện đọc; lưu từ vào sổ và ôn bằng thẻ lật.
- **Nghe chép chính tả (`/nghe-chep`):** nghe câu trong truyện đọc, gõ lại bằng romaji hoặc kana, chấm theo từng âm tiết (đúng, sai, thiếu, thừa).
- **Kanji viết tay và gợi nhớ (`/ai/kanji`):** duyệt Kanji theo bộ thủ (xem những chữ cùng bộ), hoạt ảnh thứ tự nét, tập viết có chấm từng nét (số nét, thứ tự, chiều viết), tra Kanji bằng nét vẽ hoặc ảnh chụp, câu chuyện gợi nhớ ghép từ bộ thủ (AI viết hoặc gợi ý tự động) và lưu câu chuyện của riêng mình. Nhận dạng nét chạy ngay trên trình duyệt.
- **Ngữ pháp AI (`/ai/ngu-phap`):** phân tích câu phức (cụm, vai trò, cách đọc, mẫu ngữ pháp, bản dịch) và so sánh các mẫu dễ nhầm (9 cặp N5 - N4 soạn sẵn kèm câu hỏi thử, cặp khác hỏi AI).
- **Kế hoạch học cá nhân (trong `/hoc`):** chia phút mỗi ngày cho ôn tập và bài mới, số bài mỗi tuần, có kịp ngày thi không, lịch 4 tuần, kỹ năng cần tập trung; tự điều chỉnh lại mỗi tuần.
- **Luyện thêm từ điểm yếu (`/on-tap/luyen-them`):** bộ bài tập sinh từ thẻ hay quên và câu sai; câu làm sai tự vào lịch ôn hôm nay.
- **Luyện phát âm (`/ai/phat-am`):** chấm từng mora, nhắc trường âm, っ, ん, âm đục; đồ thị cao độ giọng Tokyo và giọng người học. Âm thanh xử lý trên trình duyệt (cần Chrome hoặc Edge), máy chủ chỉ nhận chữ.
- **Tài khoản:** quên / đặt lại mật khẩu, hồ sơ và mục tiêu học, xuất dữ liệu cá nhân, yêu cầu xoá tài khoản (chờ 30 ngày), báo lỗi nội dung.
- **Quản trị nội dung:** soạn bài, ngân hàng câu hỏi, kiểm duyệt bốn mắt, xuất bản, xử lý phiếu báo lỗi, thiết kế lộ trình (kéo thả bài vào chặng, tối đa 5 bài mỗi chặng), trợ lý soạn bài (sinh câu hỏi từ bài đọc, gợi ý câu ví dụ, rà soát tiếng Nhật; bản AI soạn luôn vào dạng nháp chờ duyệt).
- **Quản trị hệ thống:** quản lý người dùng (tìm, khoá kèm lý do, đổi vai trò, lịch sử thao tác), báo cáo thống kê (xuất CSV), giám sát AI (lượt gọi, tỉ lệ lỗi, độ trễ, chi phí, cảnh báo) và bật / tắt, đổi hạn mức từng tính năng AI.
- **Kiểm tra kết nối AI:** trang Quản trị > AI có nút gọi thử AI, báo ngay khoá sai, sai tên mô hình hay hết hạn mức.
- **Hướng dẫn sử dụng:** lần đầu vào web có phần giới thiệu dạng spotlight (làm tối trang, khoét sáng từng phần: menu, ôn tập, luyện tập, giao diện, tài khoản); lần đầu mở Lộ trình, Luyện tập, Truyện đọc, Từ điển, Nghe chép, Kanji có hướng dẫn riêng. Nút "?" trên thanh đầu trang mở lại hướng dẫn của trang đang xem; trong Giao diện có thể xem lại hoặc bật lại toàn bộ. Đã đăng nhập thì "đã xem" lưu theo tài khoản, đổi máy không hiện lại. Thêm bước mới: gắn `data-tour="..."` vào phần tử và khai báo trong `frontend/src/components/tour/tours.js`.
- **Bộ nhận diện Ekigo (`/thuong-hieu`):** logo, màu tuyến, chữ, giọng văn.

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

Quy tắc làm việc chung: xem [`CONTRIBUTING.md`](CONTRIBUTING.md).
