// Bài học (UC07) - Phụ trách: Chiến - Đợt 1
// Đầu trang là biển tên ga (駅名標) của bài: tên bài ở giữa, ga trước và ga sau ở hai bên dải màu tuyến.
import { Link, Navigate, useParams } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { StationCode, lineColor } from "../../components/transit";
import { useApi } from "../../lib/cache";
import ReportIssueButton from "../feedback/ReportIssueButton";
import { PageState, stationNo } from "./LessonShell";
import { useLesson } from "./useLesson";

function useNeighbors(lessonId) {
  const { data: roadmap } = useApi("/learning/my-roadmap");
  if (!roadmap) return {};
  const all = roadmap.milestones.flatMap((m) => m.lessons);
  const i = all.findIndex((l) => l.id === lessonId);
  // bài của tuyến cũ (đã đổi tuyến, mở lại để ôn) không nằm trong tuyến đang học: không hiện ga trước, ga sau
  if (i < 0) return { outside: true };
  return { prev: all[i - 1], next: all[i + 1] };
}

function Neighbor({ lesson, side }) {
  if (!lesson) return <span className="text-muted">{side === "prev" ? "Ga đầu tuyến" : "Ga cuối tuyến"}</span>;
  const label = side === "prev" ? `◀ ${lesson.title}` : `${lesson.title} ▶`;
  if (!lesson.is_unlocked) return <span className="text-muted">{label} 🔒</span>;
  return (
    <Link to={`/hoc/bai/${lesson.id}`} className="font-medium hover:underline">
      {label}
    </Link>
  );
}

function Part({ to, title, detail, done, last }) {
  return (
    <li className={last ? "" : "border-b border-line"}>
      <Link to={to} className="flex items-center gap-4 px-5 py-4 hover:bg-platform">
        <span
          className="h-4 w-4 shrink-0 rounded-full border-[3px]"
          style={{ borderColor: done ? "var(--color-ok)" : "var(--color-line)", background: done ? "var(--color-ok)" : "white" }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-muted">{detail}</p>
        </div>
        <span className={`text-sm font-semibold ${done ? "text-ok" : "text-brand"}`}>{done ? "Đã xong" : "Học"}</span>
      </Link>
    </li>
  );
}

export default function LessonPage() {
  const { lessonId } = useParams();
  const { lesson, error, loading } = useLesson(lessonId);
  const { prev, next, outside } = useNeighbors(lessonId);
  if (loading || error) return <PageState loading={loading} error={error} />;
  // Bài chữ cái (mở từ kế hoạch học, đường dẫn cũ...) có màn học riêng
  if (lesson.kind === "kana") return <Navigate to={`/hoc/chu-cai/${lesson.id}`} replace />;

  const p = lesson.progress;
  const base = `/hoc/bai/${lesson.id}`;
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <BackBar to="/hoc">
        <Crumb>
          <Link to="/hoc" className="hover:text-brand">
            Lộ trình của tôi
          </Link>
        </Crumb>
        <Crumb last>{lesson.title}</Crumb>
      </BackBar>

      <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex flex-col items-center px-6 pt-7 pb-5 text-center">
          <StationCode level={lesson.level} number={stationNo(lesson.code)} size="lg" />
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{lesson.title}</h1>
          {lesson.description && <p className="mt-2 max-w-prose text-muted">{lesson.description}</p>}
        </div>
        <div className="h-2.5" style={{ background: lineColor(lesson.level) }} />
        {!outside && (
          <div className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
            <Neighbor lesson={prev} side="prev" />
            <Neighbor lesson={next} side="next" />
          </div>
        )}
      </div>

      <h2 className="mt-8 text-lg font-bold">Học theo thứ tự</h2>
      <ol className="mt-3 rounded-2xl border border-line bg-surface">
        <Part to={`${base}/tu-vung`} title="Từ vựng" detail={`${lesson.vocabulary.length} từ, thẻ lật có phát âm`} done={p.vocab_done} />
        <Part to={`${base}/kanji`} title="Kanji" detail={`${lesson.kanji.length} chữ, âm On, Kun, Hán Việt`} done={p.kanji_done} />
        <Part to={`${base}/ngu-phap`} title="Ngữ pháp" detail={`${lesson.grammar.length} mẫu câu, ví dụ song ngữ`} done={p.grammar_done} />
        <Part
          to={`${base}/kiem-tra`}
          title="Kiểm tra cuối bài"
          detail={p.best_ratio != null ? `Điểm cao nhất ${Math.round(p.best_ratio * 100)}%, cần từ 80% để qua ga` : "Đúng từ 80% thì ga tiếp theo mở"}
          done={p.is_completed}
          last
        />
      </ol>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        {(p.vocab_done || p.kanji_done || p.grammar_done) && (
          <Link to={`/on-tap?lesson=${lesson.id}`} className="btn btn-ghost">
            Ôn riêng bài này
          </Link>
        )}
        <ReportIssueButton entityType="lesson" entityId={lesson.id} />
      </div>
    </section>
  );
}
