# Quy tắc làm việc

## Git

- Mỗi việc một nhánh `feature/<việc>`, ví dụ `feature/flashcard`. Bắt đầu làm thì kéo `main` mới nhất: `git pull origin main`.
- Commit ghi rõ việc đã làm, ví dụ `Luyện tập: thêm chế độ nghe và chọn`.
- Không commit `.env`, `node_modules/`, `.venv/`, `dist/`.
- Cài thư viện frontend bằng `npm ci` để không làm thay đổi `package-lock.json`; chỉ dùng `npm install <gói>` khi thật sự thêm thư viện mới.

## Backend

- Đường dẫn API bắt đầu bằng `/api/<module>`. Đặt endpoint trong `backend/app/modules/<module>/router.py`; nghiệp vụ dài thì tách `service.py`, dữ liệu vào/ra để ở `schemas.py` (Pydantic).
- Truy vấn database bằng `get_admin_client()` trong `app/core/supabase.py`.
- Lấy người dùng hiện tại: `user: CurrentUser = Depends(get_current_user)`. Chỉ Admin: `Depends(require_admin)`; vai trò cụ thể: `Depends(require_roles("moderator", "superadmin"))`.
- Lỗi trả `HTTPException` với `detail` tiếng Việt, người dùng đọc hiểu được.
- Thay đổi schema thì thêm file trong `backend/db/migrations/`, không sửa trực tiếp bảng đang chạy.

## Frontend

- Trang của module nào nằm trong `frontend/src/features/<module>/`, khai báo đường dẫn trong `routes.jsx` của module đó (`access`: `public`, `learner` hoặc `admin`).
- Gọi API bằng `api.get / api.post ...` trong `src/lib/api.js`; token đăng nhập tự gắn vào. Không gọi thẳng Supabase.
- Màu lấy từ token trong `src/index.css` (`bg-surface`, `text-muted`, `bg-brand`, `text-on-brand`, `bg-n5`...), không gắn mã màu rời, để mọi theme đều hiển thị đúng.
- Nút dùng class `btn btn-primary` hoặc `btn btn-ghost`; ô nhập dùng `field`; khung dùng `panel`.
- Chữ Nhật thêm `lang="ja"` và class `font-jp`. Kanji có Furigana dùng thẻ `<ruby>漢字<rt>かんじ</rt></ruby>`.
- Hiệu ứng dùng thư viện `motion` (`motion/react`). Hiệu ứng tự tắt khi người dùng chọn giảm chuyển động.

## Trước khi gộp vào `main`

- `cd backend && pytest` xanh.
- `cd frontend && npm run build` không lỗi, `npx eslint src` không có error.
- Tự chạy thử chức năng ở bề ngang máy tính và điện thoại (390px).
