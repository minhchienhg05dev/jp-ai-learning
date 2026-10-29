// Xem toàn bộ nội dung bài ở chế độ chỉ đọc (dùng ở trang kiểm duyệt). Phụ trách: Long.
import { QuestionPreview } from "./QuestionForm";

export default function LessonPreview({ lesson }) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold">Từ vựng ({lesson.vocabulary.length})</h3>
        <table className="mt-2 w-full text-sm">
          <tbody>
            {lesson.vocabulary.map((v) => (
              <tr key={v.id} className="border-t border-line">
                <td className="py-1.5 pr-3 font-jp">
                  <ruby>
                    {v.word}
                    <rt>{v.furigana}</rt>
                  </ruby>
                </td>
                <td className="pr-3 text-muted">{v.han_viet}</td>
                <td className="pr-3">{v.meaning_vi}</td>
                <td className="font-jp text-muted">
                  {v.example_ja} {v.example_vi && `(${v.example_vi})`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <h3 className="font-semibold">Kanji ({lesson.kanji.length})</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {lesson.kanji.map((k) => (
            <li key={k.id}>
              <span className="font-jp text-xl">{k.character}</span> {k.han_viet} · {k.meaning_vi} · On {k.on_reading || "-"} · Kun{" "}
              {k.kun_reading || "-"} · {k.stroke_count || "?"} nét
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="font-semibold">Ngữ pháp ({lesson.grammar.length})</h3>
        {lesson.grammar.map((g) => (
          <div key={g.id} className="mt-2 text-sm">
            <p className="font-jp font-semibold text-brand">{g.pattern}</p>
            <p>
              {g.meaning_vi}
              {g.usage && ` · ${g.usage}`}
            </p>
            <ul className="ml-4 list-disc">
              {g.examples.map((ex, i) => (
                <li key={i}>
                  <span className="font-jp">{ex.ja}</span> <span className="text-muted">{ex.vi}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div>
        <h3 className="font-semibold">Câu hỏi kiểm tra ({lesson.questions.length})</h3>
        <div className="mt-2 space-y-3">
          {lesson.questions.map((q) => (
            <QuestionPreview key={q.id} q={q} />
          ))}
        </div>
      </div>
    </div>
  );
}
