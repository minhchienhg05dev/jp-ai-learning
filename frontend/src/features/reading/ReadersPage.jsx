// Danh sách truyện đọc theo cấp (Học tập: đọc hiểu có tra từ khi chạm).
import { BookOpen, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import BackBar, { Crumb } from "../../components/BackButton";
import { lineColor } from "../../components/transit";
import { useApi } from "../../lib/cache";
import { PageState } from "../learning/LessonShell";
import { useReaders } from "./hooks";

export default function ReadersPage() {
  const { stories, error } = useReaders();
  const { isLoggedIn } = useAuth();
  const { data: progress } = useApi(isLoggedIn ? "/learning/readers/progress" : null);
  const [level, setLevel] = useState("");
  const shown = (stories || []).filter((s) => !level || s.level === level);

  return (
    <section className="mx-auto max-w-5xl px-4 py-8">
      <BackBar to="/luyen-tap" className="mb-5">
        <Crumb>Luyện tập</Crumb>
        <Crumb last>Truyện đọc</Crumb>
      </BackBar>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Truyện đọc theo cấp</h1>
          <p className="mt-1 max-w-2xl text-muted">Truyện ngắn viết bằng từ vựng N5 - N4. Chạm vào một từ để xem nghĩa, nghe từng câu, bật furigana khi cần, rồi trả lời câu hỏi đọc hiểu.</p>
        </div>
        <div className="flex gap-1 rounded-full bg-surface-2 p-1">
          {["", "N5", "N4"].map((l) => (
            <button key={l || "all"} onClick={() => setLevel(l)} className={`rounded-full px-3 py-1 text-sm font-medium transition-colors duration-150 ${level === l ? "bg-surface text-ink shadow-[var(--shadow-sm)]" : "text-muted hover:text-ink"}`}>
              {l || "Tất cả"}
            </button>
          ))}
        </div>
      </div>
      {!stories ? (
        <div className="mt-8">
          <PageState loading={!error} error={error} />
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {shown.map((s) => {
            const p = progress?.[s.id];
            return (
              <li key={s.id}>
                <Link to={`/doc/${s.id}`} className="panel lift group flex h-full flex-col p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span className="rounded-full px-2 py-0.5 text-on-line" style={{ background: lineColor(s.level) }}>
                      {s.level}
                    </span>
                    <span className="text-muted tabular-nums">{s.sentences.length} câu</span>
                    {p && (
                      <span className="ml-auto inline-flex items-center gap-1 text-ok">
                        <CheckCircle2 size={14} /> Đã đọc · {p.best}/{p.total}
                      </span>
                    )}
                  </div>
                  <p lang="ja" className="mt-3 font-jp text-2xl font-bold">{s.title}</p>
                  <p className="font-semibold">{s.title_vi}</p>
                  <p className="mt-1 text-sm text-muted">{s.intro}</p>
                  <p lang="ja" className="mt-3 line-clamp-2 font-jp text-sm text-muted">{s.sentences.slice(0, 2).map((x) => x.ja).join("")}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-brand">
                    <BookOpen size={15} /> {p ? "Đọc lại" : "Đọc truyện"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
