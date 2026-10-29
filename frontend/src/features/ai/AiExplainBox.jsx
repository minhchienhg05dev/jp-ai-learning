// AI giải thích lỗi sai (UC19) - Phụ trách: Chiến - Đợt 1
// Đặt dưới câu trả lời sai: <AiExplainBox questionId={...} chosenKey={...} />
import { useState } from "react";
import { api } from "../../lib/api";
import ReportIssueButton from "../feedback/ReportIssueButton";

export default function AiExplainBox({ questionId, chosenKey }) {
  const [state, setState] = useState("idle"); // idle | loading | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [rated, setRated] = useState("");

  async function ask() {
    setState("loading");
    setError("");
    try {
      setResult(await api.post("/ai/explain", { question_id: questionId, chosen_key: chosenKey }));
      setState("done");
    } catch (e) {
      setError(e.message);
      setState("error");
    }
  }

  async function rate(rating) {
    if (!result?.log_id) return;
    try {
      await api.post(`/ai/logs/${result.log_id}/rating`, { rating });
      setRated(rating);
    } catch {
      /* đánh giá không quan trọng, lỗi thì bỏ qua */
    }
  }

  if (state === "idle" || state === "error")
    return (
      <div className="mt-3">
        <button
          onClick={ask}
          className="rounded-lg border border-brand px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft"
        >
          ✨ Giải thích bằng AI
        </button>
        {error && <p className="mt-2 text-sm text-err">{error}</p>}
      </div>
    );

  if (state === "loading") return <p className="mt-3 text-sm text-muted">AI đang soạn lời giải thích...</p>;

  return (
    <div className="mt-3 rounded-lg border border-brand/30 bg-brand-soft p-3 text-sm">
      <p className="mb-1 text-xs font-medium text-brand">
        {result.ai_generated ? "Nội dung do AI tạo, có thể chưa chính xác" : "AI đang tạm tắt, đây là lời giải thích của biên tập viên"}
      </p>
      <p className="whitespace-pre-line">{result.content}</p>
      {result.log_id && (
        <div className="mt-2 flex items-center gap-3 text-xs">
          {rated ? (
            <span className="text-muted">Cảm ơn bạn đã đánh giá.</span>
          ) : (
            <>
              <button onClick={() => rate("helpful")} className="text-ok hover:underline">
                👍 Hữu ích
              </button>
              <button onClick={() => rate("wrong")} className="text-err hover:underline">
                👎 Sai
              </button>
            </>
          )}
          <span className="ml-auto">
            <ReportIssueButton entityType="ai_explanation" entityId={questionId} />
          </span>
        </div>
      )}
    </div>
  );
}
