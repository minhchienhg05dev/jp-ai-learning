// Lộ trình của tôi (UC07) - Phụ trách: Chiến - Đợt 1
// Vẽ lộ trình như một tuyến tàu: mỗi bài là một ga, ga đã qua có dấu đỏ, ga còn khoá nằm sau đoạn ray xám.
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { LineMark, StationCode, StationRow, Stamp, lineColor } from "../../components/transit";
import { prefetch, useApi } from "../../lib/cache";
import { PageState } from "./LessonShell";
import BackBar, { Crumb } from "../../components/BackButton";

const stationNumber = (code, fallback) => Number(/_L(\d+)/.exec(code || "")?.[1]) || fallback;

function Parts({ lesson }) {
  const parts = [
    ["Từ vựng", lesson.vocab_done],
    ["Kanji", lesson.kanji_done],
    ["Ngữ pháp", lesson.grammar_done],
  ];
  return (
    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {parts.map(([label, done]) => (
        <span key={label} className={done ? "text-ok" : "text-muted"}>
          {done ? "✓" : "○"} {label}
        </span>
      ))}
      <span className={lesson.is_completed ? "text-ok" : "text-muted"}>
        {lesson.best_ratio != null ? `Kiểm tra ${Math.round(lesson.best_ratio * 100)}%` : "○ Kiểm tra"}
      </span>
    </p>
  );
}

function NextStation({ level, lesson, number }) {
  return (
    <div className="flex flex-wrap items-center gap-5 rounded-2xl border-2 bg-surface p-5" style={{ borderColor: lineColor(level) }}>
      <StationCode level={level} number={number} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">Ga tiếp theo</p>
        <p className="text-xl font-bold">{lesson.title}</p>
        <Parts lesson={lesson} />
      </div>
      <Link to={`/hoc/bai/${lesson.id}`} className="rounded-lg bg-brand px-5 py-3 font-semibold text-on-brand hover:bg-brand/90">
        Vào học
      </Link>
    </div>
  );
}

export default function MyRoadmapPage() {
  const { data: roadmap, error, loading } = useApi("/learning/my-roadmap");

  // Tải trước nội dung các bài đã mở khoá: bấm vào là hiện ngay
  useEffect(() => {
    roadmap?.milestones
      .flatMap((m) => m.lessons)
      .filter((l) => l.is_unlocked)
      .forEach((l) => prefetch(`/learning/lessons/${l.id}`));
  }, [roadmap]);

  if (loading || error) return <PageState loading={loading} error={error} />;

  const level = roadmap.level;
  const all = roadmap.milestones.flatMap((m) => m.lessons);
  const done = all.filter((l) => l.is_completed).length;
  const next = all.find((l) => l.is_unlocked && !l.is_completed);
  let index = 0;

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <BackBar className="mb-5">
        <Crumb last>Lộ trình của tôi</Crumb>
      </BackBar>
      <div className="flex items-center gap-3">
        <LineMark level={level} />
        <h1 className="text-2xl font-bold">{roadmap.title}</h1>
      </div>
      {roadmap.description && <p className="mt-1 text-muted">{roadmap.description}</p>}
      <div className="mt-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-2" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%`, background: lineColor(level) }} />
        </div>
        <span className="text-sm font-medium tabular-nums">
          Đã qua {done}/{all.length} ga
        </span>
      </div>

      {next && (
        <div className="mt-6">
          <NextStation level={level} lesson={next} number={stationNumber(next.code, all.indexOf(next) + 1)} />
        </div>
      )}
      {!next && all.length > 0 && (
        <p className="mt-6 rounded-2xl border border-line bg-surface p-5 font-medium">Bạn đã qua mọi ga hiện có trên tuyến này. Bài mới sẽ được mở thêm.</p>
      )}

      {roadmap.milestones.map((m) => (
        <div key={m.id} className="mt-10">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
            <h2 className="text-lg font-bold">{m.title}</h2>
            <p className="text-sm text-muted">Qua ga khi đúng từ {Math.round(m.pass_ratio * 100)}% bài kiểm tra</p>
          </div>
          {m.lessons.length === 0 ? (
            <p className="text-sm text-muted">Chặng này đang được biên soạn.</p>
          ) : (
            <ol>
              {m.lessons.map((l) => {
                index += 1;
                const state = l.is_completed ? "done" : l.is_unlocked ? "current" : "locked";
                const number = stationNumber(l.code, index);
                const row = (
                  <div className={`flex items-start gap-4 rounded-xl px-3 py-2.5 sm:items-center ${state === "locked" ? "" : "hover:bg-surface"}`}>
                    <StationCode level={level} number={number} muted={state === "locked"} />
                    <div className="min-w-0 flex-1">
                      <p className={`font-semibold ${state === "locked" ? "text-muted" : ""}`}>{l.title}</p>
                      {state === "locked" ? (
                        <p className="text-sm text-muted">🔒 Mở khi qua ga trước</p>
                      ) : (
                        <Parts lesson={l} />
                      )}
                    </div>
                    {state === "done" && <Stamp caption={l.best_ratio != null ? `${Math.round(l.best_ratio * 100)}%` : undefined} />}
                    {state === "current" && (
                      <span className="rounded-md px-2 py-1 text-xs font-semibold text-on-line" style={{ background: lineColor(level) }}>
                        Đang học
                      </span>
                    )}
                  </div>
                );
                return (
                  <StationRow key={l.id} level={level} state={state} isFirst={index === 1} isLast={index === all.length}>
                    {state === "locked" ? row : <Link to={`/hoc/bai/${l.id}`}>{row}</Link>}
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
