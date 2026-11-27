// Chi tiết tuyến công khai (UC01) - Phụ trách: Long - Đợt 1
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import BackBar, { Crumb } from "../../components/BackButton";
import { LineMark, StationCode, StationRow, lineColor } from "../../components/transit";
import Photo from "../../components/Photo";
import { useApi } from "../../lib/cache";
import { LINE_PHOTOS } from "../../lib/photos";

// Mã ga: bài chữ cái K01 - K10 (chặng Nhập môn), bài thường theo số bài
const stationNo = (code, fallback) => {
  const kana = /_K(\d+)/.exec(code || "")?.[1];
  if (kana) return `K${kana}`;
  return Number(/_L(\d+)/.exec(code || "")?.[1]) || fallback;
};
// Đã đăng nhập thì vào thẳng bài thật: bài chữ cái có màn học riêng, bài thường vào trang bài học
const lessonHref = (l) => (/_K\d+/.test(l.code || "") ? `/hoc/chu-cai/${l.id}` : `/hoc/bai/${l.id}`);
// Tên chặng lưu kèm số cũ ("Chặng 1 - Làm quen", "Nhập môn 1: Hiragana"): bỏ số, dùng số thứ tự hiện tại
const milestoneTitle = (t) => t.replace(/^(Chặng|Nhập môn)\s*\d+\s*[-:·]\s*/i, "");

export default function RoadmapDetailPage() {
  const { code } = useParams();
  const { isLoggedIn } = useAuth();
  const { data: roadmap, error } = useApi(`/catalog/roadmaps/${code}`);

  if (error) return <p className="mx-auto max-w-3xl px-4 py-10 text-err">{error}</p>;
  if (!roadmap) return <p className="mx-auto max-w-3xl px-4 py-10 text-muted">Đang tải...</p>;

  const level = roadmap.level;
  const photo = LINE_PHOTOS[level];
  const total = roadmap.milestones.reduce((n, m) => n + m.lessons.length, 0);
  let index = 0;

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <BackBar to="/lo-trinh">
        <Crumb>
          <Link to="/lo-trinh" className="hover:text-brand">
            Các tuyến JLPT
          </Link>
        </Crumb>
        <Crumb last>Tuyến {level}</Crumb>
      </BackBar>
      {photo && (
        <figure className="relative mt-4 overflow-hidden rounded-2xl shadow-[var(--shadow-md)]">
          <Photo id={photo.id} alt={photo.alt} position={photo.pos} sizes="(min-width: 768px) 736px, 100vw" priority className="aspect-[16/9] sm:aspect-[3/1]" />
          <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: lineColor(level) }} aria-hidden="true" />
          <figcaption className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] items-baseline gap-2 rounded-full bg-black/60 px-3.5 py-1.5 text-white backdrop-blur-sm">
            <span lang="ja" className="font-jp font-bold">
              {photo.w}
            </span>
            <span className="truncate text-sm text-white/85">{photo.vi}</span>
          </figcaption>
        </figure>
      )}
      <div className="mt-5 flex items-center gap-3">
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
          <h2 className="mb-3 flex items-center gap-3 border-b border-line pb-2 text-lg font-bold">
            <span className="rounded-md px-2 py-0.5 text-xs font-bold text-on-line" style={{ background: lineColor(level) }}>
              Chặng {m.order_no}
            </span>
            {milestoneTitle(m.title)}
          </h2>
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
                      {isLoggedIn ? (
                        <Link to={lessonHref(l)} className="shrink-0 text-sm font-semibold text-brand hover:underline">
                          Vào học
                        </Link>
                      ) : l.is_sample ? (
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
