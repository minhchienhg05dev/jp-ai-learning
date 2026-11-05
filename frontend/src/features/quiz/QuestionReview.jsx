// Hiển thị một câu đã chấm: tô xanh đáp án đúng, tô đỏ phương án chọn sai, giải thích từng phương án.
import AiExplainBox from "../ai/AiExplainBox";
import ReportIssueButton from "../feedback/ReportIssueButton";

// notebook: dùng ở Sổ tay lỗi sai (không có câu trả lời của lượt hiện tại)
export default function QuestionReview({ index, item, notebook = false }) {
  return (
    <article
      className={`rounded-xl border bg-surface p-4 ${item.is_correct ? "border-ok/40" : "border-err/40"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-jp font-medium">
          {index != null && <span className="mr-1 text-muted">Câu {index + 1}.</span>}
          {item.question_text}
        </p>
        {!notebook && (
          <span className={`shrink-0 text-sm font-medium ${item.is_correct ? "text-ok" : "text-err"}`}>
            {item.is_correct ? "Đúng" : "Sai"}
          </span>
        )}
      </div>
      <ul className="mt-3 space-y-2">
        {item.options.map((o) => {
          const isCorrect = o.key === item.correct_key;
          const isChosenWrong = o.key === item.chosen_key && !isCorrect;
          return (
            <li
              key={o.key}
              className={`rounded-lg border px-3 py-2 text-sm ${
                isCorrect ? "border-ok bg-ok/5" : isChosenWrong ? "border-err bg-err/5" : "border-line"
              }`}
            >
              <p className="font-jp">
                <span className="font-medium">{o.key}.</span> {o.text}
                {isCorrect && <span className="ml-2 text-ok">✓ đáp án đúng</span>}
                {isChosenWrong && <span className="ml-2 text-err">✗ bạn chọn</span>}
              </p>
              {o.explain && <p className="mt-1 text-muted">{o.explain}</p>}
            </li>
          );
        })}
      </ul>
      {!notebook && item.chosen_key == null && <p className="mt-2 text-sm text-err">Bạn chưa trả lời câu này.</p>}
      <p className="mt-3 text-sm">
        <span className="font-medium">Giải thích: </span>
        {item.explanation}
      </p>
      {!item.is_correct && <AiExplainBox questionId={item.question_id} chosenKey={item.chosen_key} />}
      <div className="mt-2 text-right">
        <ReportIssueButton entityType="question" entityId={item.question_id} />
      </div>
    </article>
  );
}
