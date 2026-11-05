// Chi tiết tuyến công khai (UC01) - Phụ trách: Long - Đợt 1
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { LineMark, StationCode, StationRow, lineColor } from "../../components/transit";
import { api } from "../../lib/api";

const stationNo = (code, fallback) => Number(/_L(\d+)/.exec(code || "")?.[1]) || fallback;

export default function RoadmapDetailPage() {
  const { code } = useParams();
  const { isLoggedIn } = useAuth();
  const [roadmap, setRoadmap] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/catalog/roadmaps/${code}`).then(setRoadmap).catch((e) => setError(e.message));
  }, [code]);

  if (error) return <p className="mx-auto max-w-3xl px-4 py-10 text-err">{error}</p>;
  if (!roadmap) return <p className="mx-auto max-w-3xl px-4 py-10 text-muted">Đang tải...</p>;

  const level = roadmap.level;
  const total = roadmap.milestones.reduce((n, m) => n + m.lessons.length, 0);
  let index = 0;

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <Link to="/lo-trinh" className="text-sm text-muted hover:text-brand">
        ◀ Các tuyến JLPT
      </Link>
      <div className="mt-3 flex items-center gap-3">
        <LineMark level={level} />
        <h1 className="text-3xl font-bold">{roadmap.title}</h1>
      </div>
      {roadmap.description && <p className="mt-2 text-muted">{roadmap.description}</p>}
      <p className="mt-2 text-sm">
        {roadmap.milestones.length} chặng, {total} ga{roadmap.estimated_weeks ? `, khoảng ${roadmap.estimated_weeks} tuần` : ""}
      </p>

      <div className="mt-5 rounded-xl border-l-4 bg-surface p-4" style={{ borderColor: lineColor(level) }}>
        {isLoggedIn ? (
          <p>
            Bạn đã có tài khoản.{" "}
            <Link to="/hoc" className="font-semibold text-brand underline">
              Vào Lộ trình của tôi
            </Link>
          </p>
        ) : (
          <p>
            Học thử ga có nút <b>Học thử</b>.{" "}
            <Link to="/dang-ky" className="font-semibold text-brand underline">
              Đăng ký miễn phí
            </Link>{" "}
            để làm bài kiểm tra, lưu tiến độ và mở các ga tiếp theo.
          </p>
        )}
      </div>

      {roadmap.milestones.map((m) => (
        <div key={m.id} className="mt-10">
          <h2 className="mb-3 border-b border-line pb-2 text-lg font-bold">{m.title}</h2>
          {m.lessons.length === 0 ? (
            <p className="text-sm text-muted">Chặng này đang được biên soạn.</p>
          ) : (
            <ol>
              {m.lessons.map((l) => {
                index += 1;
                return (
                  <StationRow key={l.id} level={level} state="open" isFirst={index === 1} isLast={index === total}>
                    <div className="flex items-start gap-4 px-3 py-2.5 sm:items-center">
                      <StationCode level={level} number={stationNo(l.code, index)} />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{l.title}</p>
                        {l.description && <p className="text-sm text-muted">{l.description}</p>}
                      </div>
                      {l.is_sample ? (
                        <Link
                          to={`/lo-trinh/${roadmap.code}/hoc-thu/${l.id}`}
                          className="shrink-0 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand/90"
                        >
                          Học thử
                        </Link>
                      ) : (
                        <span className="shrink-0 text-sm text-muted">Cần tài khoản</span>
                      )}
                    </div>
                  </StationRow>
                );
              })}
            </ol>
          )}
        </div>
      ))}
    </section>
  );
}
