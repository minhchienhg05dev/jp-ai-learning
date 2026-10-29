// Khung chung của các trang trong một bài: tiêu đề, đường dẫn quay lại, trạng thái tải và lỗi.
import { Link } from "react-router-dom";

export function PageState({ loading, error }) {
  if (loading) return <p className="p-6 text-muted">Đang tải...</p>;
  if (error)
    return (
      <div className="mx-auto max-w-3xl p-6">
        <p className="rounded-lg border border-err/30 bg-white p-4 text-err">{error}</p>
        <Link to="/hoc" className="mt-4 inline-block text-brand underline">
          Về Lộ trình của tôi
        </Link>
      </div>
    );
  return null;
}

export default function LessonShell({ lesson, title, children }) {
  return (
    <section className="mx-auto max-w-3xl p-6">
      <nav className="text-sm text-muted">
        <Link to="/hoc" className="hover:text-brand">
          Lộ trình của tôi
        </Link>
        {" / "}
        <Link to={`/hoc/bai/${lesson.id}`} className="hover:text-brand">
          {lesson.title}
        </Link>
        {title && ` / ${title}`}
      </nav>
      <h1 className="mt-2 text-2xl font-semibold">{title || lesson.title}</h1>
      {children}
    </section>
  );
}

export function DoneButton({ done, onClick, label = "Đánh dấu đã học xong" }) {
  return done ? (
    <p className="mt-6 font-medium text-ok">✓ Đã học xong phần này</p>
  ) : (
    <button onClick={onClick} className="mt-6 rounded-lg bg-brand px-4 py-2 font-medium text-white hover:opacity-90">
      {label}
    </button>
  );
}
