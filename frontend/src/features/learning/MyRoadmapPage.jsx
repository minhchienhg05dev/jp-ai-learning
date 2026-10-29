// Lộ trình của tôi (UC07) - Phụ trách: Chiến - Đợt 1
// Gọi GET /api/learning/my-roadmap: chặng -> bài, bài khoá có ổ khoá, bài đã xong có dấu tích.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { PageState } from "./LessonShell";

function PartBadge({ done, label }) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs ${done ? "bg-brand-soft text-brand" : "bg-line/60 text-muted"}`}>
      {done ? "✓ " : ""}
      {label}
    </span>
  );
}

function LessonCard({ lesson }) {
  const body = (
    <div
      className={`rounded-xl border bg-white p-4 ${
        lesson.is_unlocked ? "border-line hover:border-brand" : "border-line opacity-60"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted">{lesson.code}</p>
          <h3 className="font-medium">{lesson.title}</h3>
          {lesson.description && <p className="mt-1 text-sm text-muted">{lesson.description}</p>}
        </div>
        <span className="text-xl" aria-label={lesson.is_unlocked ? "đã mở" : "đang khoá"}>
          {lesson.is_completed ? "✅" : lesson.is_unlocked ? "📖" : "🔒"}
        </span>
      </div>
      {lesson.is_unlocked && (
        <div className="mt-3 flex flex-wrap gap-2">
          <PartBadge done={lesson.vocab_done} label="Từ vựng" />
          <PartBadge done={lesson.kanji_done} label="Kanji" />
          <PartBadge done={lesson.grammar_done} label="Ngữ pháp" />
          <PartBadge
            done={lesson.is_completed}
            label={lesson.best_ratio != null ? `Kiểm tra ${Math.round(lesson.best_ratio * 100)}%` : "Kiểm tra"}
          />
        </div>
      )}
      {!lesson.is_unlocked && <p className="mt-2 text-sm text-muted">Hoàn thành bài trước để mở khoá.</p>}
    </div>
  );
  return lesson.is_unlocked ? <Link to={`/hoc/bai/${lesson.id}`}>{body}</Link> : body;
}

export default function MyRoadmapPage() {
  const [roadmap, setRoadmap] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/learning/my-roadmap")
      .then(setRoadmap)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading || error) return <PageState loading={loading} error={error} />;

  const all = roadmap.milestones.flatMap((m) => m.lessons);
  const done = all.filter((l) => l.is_completed).length;

  return (
    <section className="mx-auto max-w-3xl p-6">
      <p className="text-sm text-muted">Lộ trình {roadmap.level}</p>
      <h1 className="text-2xl font-semibold">{roadmap.title}</h1>
      {roadmap.description && <p className="mt-1 text-muted">{roadmap.description}</p>}
      <div className="mt-4">
        <div className="h-2 rounded-full bg-line">
          <div
            className="h-2 rounded-full bg-brand"
            style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }}
          />
        </div>
        <p className="mt-1 text-sm text-muted">
          Đã hoàn thành {done}/{all.length} bài
        </p>
      </div>

      {roadmap.milestones.map((m) => (
        <div key={m.id} className="mt-8">
          <h2 className="text-lg font-semibold">{m.title}</h2>
          <p className="text-sm text-muted">Cần đúng từ {Math.round(m.pass_ratio * 100)}% ở bài kiểm tra để mở bài sau</p>
          <div className="mt-3 grid gap-3">
            {m.lessons.map((l) => (
              <LessonCard key={l.id} lesson={l} />
            ))}
            {m.lessons.length === 0 && <p className="text-sm text-muted">Chặng này chưa có bài.</p>}
          </div>
        </div>
      ))}
    </section>
  );
}
