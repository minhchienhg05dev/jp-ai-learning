# Quy tắc làm việc

Ba người code song song trong thời gian ngắn, nên ai cũng theo cùng một bộ quy tắc để gộp code không vỡ.

## Git

- Không push thẳng lên `main`.
- Mỗi việc một nhánh `feature/<tên>-<việc>`, ví dụ `feature/chien-flashcard`, `feature/long-cms`, `feature/son-seed-n5`.
- Bắt đầu làm thì kéo `main` mới nhất về nhánh mình: `git pull origin main`.
- Commit ghi mã việc trên Notion (cột Mã), ví dụ `JPAI-6: flashcard lật thẻ`.
- Xong thì mở Pull Request vào `main`. **Long** xem và gộp; PR của Long thì Chiến xem.
- Không commit `.env`, `node_modules/`, `.venv/`, `dist/`.

## Thư mục và file dùng chung

- Mỗi người chỉ sửa thư mục module của mình (bảng trong `README.md`).
- File dùng chung có chủ, cần sửa thì nhắn chủ file:
  - **Long:** `backend/app/core/` (trừ `security.py`), `backend/app/main.py`, `backend/app/modules/__init__.py`, `frontend/src/App.jsx`, `frontend/src/features/index.js`, `frontend/src/components/`, `frontend/src/lib/`, `frontend/src/index.css`
  - **Chiến:** `backend/db/` (schema, migration), `backend/requirements.txt`, `backend/app/core/security.py`, `frontend/src/auth/`
- Cần thêm thư viện frontend thì nhắn Long, thư viện backend thì nhắn Chiến, để tránh xung đột `package.json` và `requirements.txt`.

## Backend

- Đường dẫn API bắt đầu bằng `/api/<module>`. Đặt endpoint trong `backend/app/modules/<module>/router.py`; nghiệp vụ dài thì tách `service.py`, dữ liệu vào/ra để ở `schemas.py` (Pydantic).
- Truy vấn database bằng `get_admin_client()` trong `app/core/supabase.py`.
- Lấy người dùng hiện tại: `user: CurrentUser = Depends(get_current_user)`. Chỉ Admin: `Depends(require_admin)`; vai trò cụ thể: `Depends(require_roles("moderator", "superadmin"))`.
- Lỗi trả `HTTPException` với `detail` tiếng Việt, người dùng đọc hiểu được.
- Chỉ Chiến sửa schema. Cần thêm bảng hay cột thì nhắn Chiến; Chiến thêm file trong `backend/db/migrations/`.

## Frontend

- Trang của module nào nằm trong `frontend/src/features/<module>/`, khai báo đường dẫn trong `routes.jsx` của module đó (`access`: `public`, `learner` hoặc `admin`).
- Gọi API bằng `api.get / api.post ...` trong `src/lib/api.js`; token đăng nhập tự gắn vào.
- Màu và font lấy từ biến trong `src/index.css` (ví dụ `text-brand`, `bg-brand-soft`), không gắn mã màu rời.
- Chữ Kanji có Furigana dùng thẻ `<ruby>漢字<rt>かんじ</rt></ruby>`.

## Trước khi mở Pull Request

- `cd backend && pytest` xanh.
- `cd frontend && npm run build` không lỗi.
- Tự chạy thử chức năng của mình theo mục "Xong khi" trong trang việc trên Notion.
- Cập nhật trạng thái việc trên Notion.
