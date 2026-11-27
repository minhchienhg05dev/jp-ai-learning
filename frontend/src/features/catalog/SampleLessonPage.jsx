// Học thử bài mẫu (UC01) - Phụ trách: Long - Đợt 1
// Khách xem từ vựng (thẻ lật, phát âm), Kanji, ngữ pháp của bài mẫu; không có bài kiểm tra.
// Người đã đăng nhập được chuyển sang bài học thật.
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import BackBar, { Crumb } from "../../components/BackButton";
import { useApi } from "../../lib/cache";
import { speakJa } from "../learning/useLesson";

const TABS = [
  { key: "vocabulary", label: "Từ vựng" },
  { key: "kanji", label: "Kanji" },
  { key: "grammar", label: "Ngữ pháp" },
];

function Vocabulary({ items }) {
  const [open, setOpen] = useState({});
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((v) => (
        <div key={v.id} className="rounded-xl border border-line bg-surface p-4">
          <button
            type="button"
            onClick={() => setOpen((o) => ({ ...o, [v.id]: !o[v.id] }))}
            className="w-full text-left"
            aria-expanded={Boolean(open[v.id])}
          >
            <p className="font-jp text-2xl">
              <ruby>
                {v.word}
                <rt>{v.furigana}</rt>
              </ruby>
            </p>
            {open[v.id] ? (
              <div className="mt-2 text-sm">
                {v.han_viet && <p className="text-muted">{v.han_viet}</p>}
                <p className="font-medium text-brand">{v.meaning_vi}</p>
                {v.example_ja && <p className="mt-1 font-jp">{v.example_ja}</p>}
                {v.example_vi && <p className="text-muted">{v.example_vi}</p>}
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted">Bấm để xem nghĩa</p>
            )}
          </button>
          <button type="button" onClick={() => speakJa(v.word)} className="mt-2 text-sm text-muted hover:text-brand">
            🔊 Nghe
          </button>
        </div>
      ))}
    </div>
  );
}

function Kanji({ items }) {
  return (
    <div className="grid gap-3">
      {items.map((k) => (
        <div key={k.id} className="flex gap-4 rounded-xl border border-line bg-surface p-4">
          <span className="font-jp text-5xl">{k.character}</span>
          <div className="text-sm">
            <p className="font-medium">
              {k.han_viet} · {k.meaning_vi}
            </p>
            <p className="font-jp text-muted">On: {k.on_reading || "-"} · Kun: {k.kun_reading || "-"}</p>
            {k.compounds.map((c) => (
              <p key={c.word} className="font-jp">
                {c.word} ({c.furigana}): {c.meaning_vi}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Grammar({ items }) {
  return (
    <div className="space-y-3">
      {items.map((g) => (
        <div key={g.id} className="rounded-xl border border-line bg-surface p-4">
          <p className="font-jp text-lg font-semibold text-brand">{g.pattern}</p>
          <p className="font-medium">{g.meaning_vi}</p>
          {g.usage && <p className="mt-1 text-sm">{g.usage}</p>}
          <ul className="mt-2 space-y-1 text-sm">
            {g.examples.map((ex) => (
              <li key={ex.ja}>
                <span className="font-jp">{ex.ja}</span> <span className="text-muted">{ex.vi}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function SampleLessonPage() {
  const { code, lessonId } = useParams();
  const { isLoggedIn } = useAuth();
  const { data: lesson, error } = useApi(isLoggedIn ? null : `/catalog/sample-lessons/${lessonId}`);
  const [tab, setTab] = useState("vocabulary");

  if (isLoggedIn) return <Navigate to={`/hoc/bai/${lessonId}`} replace />;

  if (error)
    return (
      <section className="mx-auto max-w-3xl p-6">
        <p className="text-err">{error}</p>
        <Link to="/dang-ky" className="mt-3 inline-block font-medium text-brand underline">
          Đăng ký miễn phí
        </Link>
      </section>
    );
  if (!lesson) return <p className="p-6 text-muted">Đang tải...</p>;

  return (
    <section className="mx-auto max-w-3xl p-6">
      <BackBar to={`/lo-trinh/${code}`}>
        <Crumb>
          <Link to="/lo-trinh" className="hover:text-brand">
            Các tuyến JLPT
          </Link>
        </Crumb>
        <Crumb>
          <Link to={`/lo-trinh/${code}`} className="hover:text-brand">
            Tuyến {lesson.level}
          </Link>
        </Crumb>
        <Crumb last>Học thử</Crumb>
      </BackBar>
      <p className="mt-4 text-sm text-muted">Học thử · {lesson.code}</p>
      <h1 className="text-2xl font-semibold">{lesson.title}</h1>
      <div className="mt-4 flex gap-2 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t.key ? "border-brand font-medium text-brand" : "border-transparent text-muted"}`}
          >
            {t.label} ({lesson[t.key].length})
          </button>
        ))}
      </div>
      <div className="mt-4">
        {tab === "vocabulary" && <Vocabulary items={lesson.vocabulary} />}
        {tab === "kanji" && <Kanji items={lesson.kanji} />}
        {tab === "grammar" && <Grammar items={lesson.grammar} />}
      </div>
      <div className="mt-8 rounded-2xl bg-brand-soft p-5 text-center">
        <p className="font-medium">Muốn làm bài kiểm tra, lưu tiến độ và mở khoá bài tiếp theo?</p>
        <Link to="/dang-ky" className="mt-3 inline-block rounded-lg bg-brand px-5 py-2 font-medium text-on-brand">
          Đăng ký miễn phí
        </Link>
      </div>
    </section>
  );
}
