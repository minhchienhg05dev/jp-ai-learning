// Khóa học và lộ trình JLPT (UC01) - Phụ trách: Long - Đợt 1
// Trang công khai: khách chưa đăng nhập cũng xem được.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";

const LEVELS = [
  { level: "N5", note: "Mới bắt đầu: chào hỏi, giới thiệu, sinh hoạt hằng ngày" },
  { level: "N4", note: "Sơ cấp: hội thoại đơn giản, khoảng 300 Kanji" },
  { level: "N3", note: "Trung cấp: đọc hiểu đoạn văn ngắn, giao tiếp công việc" },
  { level: "N2", note: "Trung cao cấp: báo chí, môi trường công sở" },
  { level: "N1", note: "Cao cấp: văn bản học thuật, chuyên môn" },
];

export default function RoadmapCatalogPage() {
  const [roadmaps, setRoadmaps] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/catalog/roadmaps").then(setRoadmaps).catch((e) => setError(e.message));
  }, []);

  return (
    <section className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-semibold">Lộ trình JLPT N5 - N1</h1>
      <p className="mt-1 text-muted">
        Học theo từng chặng, mỗi bài gồm từ vựng, Kanji, ngữ pháp và bài kiểm tra. Bài mẫu học thử không cần tài khoản.
      </p>
      {error && <p className="mt-4 text-err">{error}</p>}
      {!roadmaps && !error && <p className="mt-6 text-muted">Đang tải...</p>}
      {roadmaps && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {LEVELS.map(({ level, note }) => {
            const r = roadmaps.find((x) => x.level === level);
            return r ? (
              <Link
                key={level}
                to={`/lo-trinh/${r.code}`}
                className="rounded-2xl border border-line bg-white p-5 hover:border-brand"
              >
                <span className="rounded bg-brand-soft px-2 py-0.5 text-sm font-semibold text-brand">{level}</span>
                <h2 className="mt-2 text-lg font-semibold">{r.title}</h2>
                <p className="mt-1 text-sm text-muted">{r.description || note}</p>
                <p className="mt-3 text-sm">
                  {r.lesson_count} bài học{r.estimated_weeks ? ` · khoảng ${r.estimated_weeks} tuần` : ""}
                </p>
              </Link>
            ) : (
              <div key={level} className="rounded-2xl border border-dashed border-line bg-white/60 p-5">
                <span className="rounded bg-line/60 px-2 py-0.5 text-sm font-semibold text-muted">{level}</span>
                <p className="mt-2 text-sm text-muted">{note}</p>
                <p className="mt-3 text-sm font-medium text-muted">Sắp ra mắt</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
