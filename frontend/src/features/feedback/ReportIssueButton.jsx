// Nút "Báo lỗi" gắn ở câu hỏi, bài học, khung giải thích AI (UC15, BR23).
// Dùng: <ReportIssueButton entityType="question" entityId={q.id} />
import { AnimatePresence, motion } from "motion/react";
import { Flag, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import { toast } from "../../lib/toast";

const ISSUES = {
  question: [
    ["wrong_answer", "Đáp án sai"],
    ["unclear_explanation", "Giải thích khó hiểu"],
    ["typo_furigana", "Lỗi chính tả, furigana"],
    ["other", "Khác"],
  ],
  lesson: [
    ["typo_furigana", "Lỗi chính tả, furigana"],
    ["unclear_explanation", "Giải thích khó hiểu"],
    ["audio", "Âm thanh"],
    ["other", "Khác"],
  ],
  ai_explanation: [
    ["ai_wrong", "AI giải thích sai"],
    ["unclear_explanation", "Khó hiểu"],
    ["other", "Khác"],
  ],
};

function Dialog({ entityType, entityId, onClose }) {
  const options = ISSUES[entityType] || ISSUES.lesson;
  const [issue, setIssue] = useState(options[0][0]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e) {
    e.preventDefault();
    if (text.trim().length < 10) return toast.error("Mô tả cần ít nhất 10 ký tự");
    setBusy(true);
    try {
      const r = await api.post("/feedback", { entity_type: entityType, entity_id: entityId || null, issue_type: issue, description: text.trim() });
      toast(r.message);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-4 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="panel w-full max-w-md p-5"
        initial={{ y: 40, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 40, opacity: 0 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
      >
        <div className="flex items-center justify-between">
          <p id="report-title" className="flex items-center gap-2 text-lg font-bold">
            <Flag size={18} className="text-err" /> Báo lỗi nội dung
          </p>
          <button type="button" onClick={onClose} className="rounded p-1 text-muted hover:text-ink" aria-label="Đóng">
            <X size={18} />
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">Nhóm biên soạn sẽ kiểm tra; lỗi đáp án được xử lý trong 48 giờ.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {options.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setIssue(key)}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${issue === key ? "border-brand bg-brand-soft font-semibold text-brand" : "border-line"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          maxLength={2000}
          autoFocus
          placeholder="Mô tả lỗi bạn thấy, ví dụ: đáp án đúng phải là C vì..."
          className="field mt-3 w-full resize-none"
        />
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>{text.trim().length < 10 ? `Cần thêm ${10 - text.trim().length} ký tự` : "Đủ dài rồi"}</span>
          <span>{text.length}/2000</span>
        </div>
        <button className="btn btn-primary mt-4 w-full justify-center" disabled={busy}>
          {busy ? "Đang gửi..." : "Gửi phiếu"}
        </button>
      </motion.form>
    </motion.div>
  );
}

export default function ReportIssueButton({ entityType, entityId }) {
  const { isLoggedIn } = useAuth();
  const [open, setOpen] = useState(false);
  if (!isLoggedIn)
    return (
      <Link to="/dang-nhap" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <Flag size={13} /> Đăng nhập để báo lỗi
      </Link>
    );
  return (
    <>
      <button type="button" className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-err" onClick={() => setOpen(true)}>
        <Flag size={13} /> Báo lỗi
      </button>
      <AnimatePresence>{open && <Dialog entityType={entityType} entityId={entityId} onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}
