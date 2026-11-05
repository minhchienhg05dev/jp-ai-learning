// Khung chung của các trang trong một bài: đường dẫn quay lại, tiêu đề có mã ga, trạng thái tải và lỗi.
import { Link } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { StationCode } from "../../components/transit";

export const stationNo = (code) => Number(/_L(\d+)/.exec(code || "")?.[1]) || 1;

export function PageState({ loading, error }) {
  if (loading) return <p className="mx-auto max-w-3xl px-4 py-10 text-muted">Đang tải...</p>;
  if (error)
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="rounded-xl border border-err/30 bg-surface p-4 text-err">{error}</p>
        <Link to="/hoc" className="mt-4 inline-block font-semibold text-brand underline">
          Về Lộ trình của tôi
        </Link>
      </div>
    );
  return null;
}

export default function LessonShell({ lesson, title, children }) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <BackBar to={`/hoc/bai/${lesson.id}`}>
        <Crumb>
          <Link to="/hoc" className="hover:text-brand">
            Lộ trình của tôi
          </Link>
        </Crumb>
        <Crumb>
          <Link to={`/hoc/bai/${lesson.id}`} className="hover:text-brand">
            {lesson.title}
          </Link>
        </Crumb>
        <Crumb last>{title}</Crumb>
      </BackBar>
      <div className="mt-4 flex items-center gap-3">
        <StationCode level={lesson.level} number={stationNo(lesson.code)} size="sm" />
        <h1 className="text-2xl font-bold">{title || lesson.title}</h1>
      </div>
      {children}
    </section>
  );
}

export function DoneButton({ done, onClick, label = "Đánh dấu đã học xong" }) {
  return done ? (
    <p className="mt-8 font-semibold text-ok">✓ Đã học xong phần này</p>
  ) : (
    <button onClick={onClick} className="mt-8 rounded-lg bg-brand px-5 py-3 font-semibold text-on-brand hover:bg-brand/90">
      {label}
    </button>
  );
}
