# Deploy Ekigo lên Render (miễn phí)

Frontend chạy dạng web tĩnh (không ngủ), backend FastAPI chạy gói free ở Frankfurt (gần Supabase), cấu hình trong `render.yaml`.
Database và đăng nhập vẫn là dự án Supabase hiện tại, không phải tạo lại.

## 1. Kết nối Render với GitHub

1. Vào https://render.com, đăng ký bằng tài khoản GitHub.
2. Cho phép Render đọc repo `jp-ai-learning`. Repo thuộc tài khoản `minhchienhg05dev` nên **Chiến (chủ repo) phải duyệt** khi GitHub hỏi cài ứng dụng Render.

## 2. Tạo hai dịch vụ bằng Blueprint

1. Render Dashboard > **New** > **Blueprint**, chọn repo, nhánh `main`. Render đọc `render.yaml` và tạo `ekigo-api` (backend), `ekigo-web` (frontend).
2. Render hỏi giá trị các biến bí mật. Lấy từ file `backend/.env` trên máy (tự dán, không gửi qua chat):

| Biến | Giá trị |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Như trong `backend/.env` |
| `CORS_ORIGINS` | `https://ekigo-web.onrender.com` (địa chỉ frontend, để **đầu tiên**) |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` | Như trong `backend/.env` (để trống thì AI chạy chế độ dự phòng) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Như trong `backend/.env` (để trống thì tắt nhắc học) |
| `VITE_API_URL` (của `ekigo-web`) | `https://ekigo-api.onrender.com/api` |

3. Nếu tên `ekigo-api` / `ekigo-web` đã có người dùng, Render thêm đuôi vào địa chỉ. Khi đó xem địa chỉ thật ở trang từng dịch vụ, sửa lại `CORS_ORIGINS` và `VITE_API_URL`, rồi bấm **Manual Deploy > Clear build cache & deploy** cho `ekigo-web` (biến `VITE_` được gắn vào lúc build).

## 3. Cấu hình Supabase cho địa chỉ mới

Supabase Dashboard > **Authentication > URL Configuration**:

- **Site URL**: `https://ekigo-web.onrender.com`
- **Redirect URLs**: thêm `https://ekigo-web.onrender.com/**` (giữ `http://localhost:5173/**` để vẫn chạy được ở máy)

Thiếu bước này thì đăng nhập Google và link đặt lại mật khẩu sẽ quay về localhost.

## 4. Giữ backend không ngủ

Gói free của Render cho backend ngủ sau 15 phút không có request; request đầu tiên sau đó chờ khoảng 1 phút (frontend hiện thông báo "Máy chủ đang khởi động..."). Để nhà tuyển dụng mở link là chạy ngay:

1. Vào https://cron-job.org, tạo tài khoản miễn phí.
2. Tạo job gọi `https://ekigo-api.onrender.com/api/health`, lặp **mỗi 10 phút**.

Gói free có 750 giờ chạy mỗi tháng, đủ cho một backend chạy cả tháng. Render vẫn có thể khởi động lại máy chủ bất cứ lúc nào, nên thỉnh thoảng vẫn có thể gặp lúc chờ.

## 5. Kiểm tra sau khi deploy

- `https://ekigo-api.onrender.com/api/health` trả `"supabase_configured": true`.
- Mở `https://ekigo-web.onrender.com`, tải lại ở một trang con (ví dụ `/lo-trinh`) không bị 404.
- Đăng ký, đăng nhập email, đăng nhập Google, làm một bài kiểm tra.

## 6. Trước khi đưa link vào CV

- Tạo tài khoản demo (học viên) và ghi email, mật khẩu trong CV hoặc README.
- Đặt giới hạn chi tiêu (spending limit) ở trang của nhà cung cấp AI: web công khai thì ai cũng dùng được AI.
- Muốn để repo public: hỏi ý kiến Chiến, Sơn. Lịch sử git đã được quét, không thấy khoá bí mật nào bị commit.
