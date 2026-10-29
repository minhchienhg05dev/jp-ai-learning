// Chi tiết lộ trình công khai (UC01) - Phụ trách: Long - Đợt 1
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";

export default function RoadmapDetailPage() {
  const { code } = useParams();
  const { isLoggedIn } = useAuth();
  const [roadmap, setRoadmap] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/catalog/roadmaps/${code}`).then(setRoadmap).catch((e) => setError(e.message));
  }, [code]);

  if (error) return <p className="mx-auto max-w-3xl p-6 text-err">{error}</p>;
  if (!roadmap) return <p className="p-6 text-muted">Đang tải...</p>;

  const total = roadmap.milestones.reduce((n, m) => n + m.lessons.length, 0);
  return (
    <section className="mx-auto max-w-3xl p-6">
      <Link to="/lo-trinh" className="text-sm text-muted hover:text-brand">
        ← Tất cả lộ trình
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">{roadmap.title}</h1>
      {roadmap.description && <p className="mt-1 text-muted">{roadmap.description}</p>}
      <p className="mt-2 text-sm">
        {roadmap.milestones.length} chặng · {total} bài
        {roadmap.estimated_weeks ? ` · khoảng ${roadmap.estimated_weeks} tuần` : ""}
      </p>
      <div className="mt-4 rounded-xl bg-brand-soft p-4 text-sm">
        {isLoggedIn ? (
          <>
            Bạn đã có tài khoản.{" "}
            <Link to="/hoc" className="font-medium text-brand underline">
              Vào Lộ trình của tôi
            </Link>
          </>
        ) : (
          <>
            Học thử bài mẫu miễn phí, hoặc{" "}
            <Link to="/dang-ky" className="font-medium text-brand underline">
              đăng ký
            </Link>{" "}
            để lưu tiến độ, làm bài kiểm tra và mở khoá các bài tiếp theo.
          </>
        )}
      </div>

      {roadmap.milestones.map((m) => (
        <div key={m.id} className="mt-8">
          <h2 className="text-lg font-semibold">{m.title}</h2>
          <ul className="mt-3 space-y-2">
            {m.lessons.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-4">
                <div>
                  <p className="text-xs text-muted">{l.code}</p>
                  <p className="font-medium">{l.title}</p>
                  {l.description && <p className="text-sm text-muted">{l.description}</p>}
                </div>
                {l.is_sample ? (
                  <Link
                    to={`/lo-trinh/${roadmap.code}/hoc-thu/${l.id}`}
                    className="shrink-0 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white"
                  >
                    Học thử
                  </Link>
                ) : (
                  <span className="shrink-0 text-sm text-muted">🔒 Cần đăng ký</span>
                )}
              </li>
            ))}
            {m.lessons.length === 0 && <li className="text-sm text-muted">Chặng này đang được biên soạn.</li>}
          </ul>
        </div>
      ))}
    </section>
  );
}
