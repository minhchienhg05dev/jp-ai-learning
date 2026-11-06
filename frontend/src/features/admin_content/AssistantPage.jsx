// Trợ lý soạn bài cho biên tập viên (UC24): sinh câu hỏi từ bài đọc, gợi ý câu ví dụ theo cấp, rà soát tiếng Nhật.
// Câu hỏi soạn ra chỉ là bản nháp: lưu vào ngân hàng câu hỏi ở trạng thái Nháp, gắn cờ AI, vẫn phải qua kiểm duyệt.
import { motion } from "motion/react";
import { BookOpenCheck, CheckCircle2, ClipboardCheck, Copy, FileQuestion, MessageSquareQuote, Save, Sparkles, SpellCheck2 } from "lucide-react";
import { useState } from "react";
import { EASE_OUT, SPRING_TAB } from "../../components/fx";
import { api } from "../../lib/api";
import { invalidate, useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";
import AdminShell, { NeedRole, SKILLS, btnCls, btnGhostCls, inputCls, useRoles } from "./adminUi";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"];

function Source({ res }) {
  if (!res) return null;
  const ai = res.source === "ai";
  return (
    <p className="flex items-start gap-1.5 text-xs font-semibold text-muted">
      {ai ? <Sparkles size={13} className="mt-0.5 text-brand" /> : <BookOpenCheck size={13} className="mt-0.5" />}
      {ai ? "AI soạn, cần biên tập viên kiểm tra kỹ trước khi gửi duyệt" : res.note || "Theo dữ liệu khoá học"}
    </p>
  );
}

// ------------------------------------------------------------ UC24.1
function Questions() {
  const [passage, setPassage] = useState("");
  const [level, setLevel] = useState("N5");
  const [count, setCount] = useState(3);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lessonId, setLessonId] = useState("");
  const [saved, setSaved] = useState({});
  const { data: lessons } = useApi("/admin/content/lessons");

  const gen = async () => {
    setBusy(true);
    try {
      setRes(await api.post("/admin/content/assist/questions", { passage, level, count }));
      setSaved({});
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  const save = async (q, i) => {
    if (!lessonId) return toast.error("Chọn bài học để gắn câu hỏi");
    try {
      const { ai_generated, ...rest } = q;
      const row = await api.post("/admin/content/questions", { ...rest, lesson_id: lessonId, passage: q.skill === "reading" ? passage : null, jlpt_type: "multiple_choice", ai_generated: !!ai_generated });
      setSaved((s) => ({ ...s, [i]: row.code }));
      invalidate("/admin/content/questions");
      toast(`Đã lưu nháp ${row.code} vào ngân hàng câu hỏi`);
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
      <div className="panel space-y-3 p-4">
        <label className="block text-sm font-semibold" htmlFor="passage">
          Bài đọc tiếng Nhật
        </label>
        <textarea id="passage" lang="ja" className={`${inputCls} min-h-48 font-jp`} maxLength={4000} value={passage} onChange={(e) => setPassage(e.target.value)} placeholder="Dán đoạn văn (ít nhất 20 ký tự)…" />
        <div className="flex flex-wrap items-center gap-2">
          <select className={inputCls.replace("w-full", "w-auto")} value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Cấp độ">
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <select className={inputCls.replace("w-full", "w-auto")} value={count} onChange={(e) => setCount(+e.target.value)} aria-label="Số câu">
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} câu
              </option>
            ))}
          </select>
          <button className={btnCls} disabled={busy || passage.trim().length < 20} onClick={gen}>
            {busy ? "Đang soạn…" : "Soạn câu hỏi"}
          </button>
        </div>
      </div>
      <div className="space-y-3">
        <Source res={res} />
        {res && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Gắn vào bài:</span>
            <select className={inputCls.replace("w-full", "w-auto max-w-full")} value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
              <option value="">Chọn bài học</option>
              {(lessons || []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} · {l.title}
                </option>
              ))}
            </select>
          </div>
        )}
        {res?.items.map((q, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.2, ease: EASE_OUT }} className="panel p-4">
            <p className="text-xs text-muted">
              Câu {i + 1} · {SKILLS[q.skill] || q.skill} · độ khó {Math.round(q.difficulty * 100)}%
            </p>
            <p lang="ja" className="mt-1 font-jp text-lg">{q.question_text}</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {q.options.map((o) => (
                <li key={o.key} className={`rounded-lg px-3 py-1.5 ${o.key === q.correct_key ? "bg-ok/10" : "bg-surface-2"}`}>
                  <b>{o.key}.</b> <span lang="ja" className="font-jp">{o.text}</span>
                  <span className="block text-xs text-muted">{o.explain}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm">{q.explanation}</p>
            <div className="mt-3">
              {saved[i] ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ok">
                  <CheckCircle2 size={16} /> Đã lưu nháp {saved[i]}
                </span>
              ) : (
                <button className={`${btnGhostCls} inline-flex items-center gap-1.5`} onClick={() => save(q, i)}>
                  <Save size={15} /> Lưu nháp vào ngân hàng câu hỏi
                </button>
              )}
            </div>
          </motion.div>
        ))}
        {res && !res.items.length && <p className="text-sm text-muted">Không soạn được câu nào từ bài đọc này.</p>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ UC24.2
function Examples() {
  const [term, setTerm] = useState("");
  const [level, setLevel] = useState("N5");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const gen = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      setRes(await api.post("/admin/content/assist/examples", { term, level, count: 4 }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const copy = (t) => navigator.clipboard?.writeText(t).then(() => toast("Đã chép"));
  return (
    <div className="space-y-4">
      <form className="panel flex flex-wrap items-center gap-2 p-4" onSubmit={gen}>
        <input lang="ja" className={`${inputCls} flex-1 font-jp sm:max-w-xs`} value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Từ hoặc mẫu, ví dụ 〜たことがある" maxLength={40} />
        <select className={inputCls.replace("w-full", "w-auto")} value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Cấp độ">
          {LEVELS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <button className={btnCls} disabled={busy || !term.trim()}>
          {busy ? "Đang tìm…" : "Gợi ý câu ví dụ"}
        </button>
      </form>
      <Source res={res} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {res?.items.map((x) => (
          <li key={x.ja} className="panel p-4">
            <p lang="ja" className="font-jp text-lg">{x.ja}</p>
            {x.kana && <p lang="ja" className="text-sm text-muted">{x.kana}</p>}
            <p className="mt-1 text-sm">{x.vi}</p>
            <button className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline" onClick={() => copy(`${x.ja}\n${x.vi}`)}>
              <Copy size={12} /> Chép
            </button>
          </li>
        ))}
        {res && !res.items.length && <li className="text-sm text-muted">Chưa tìm thấy câu ví dụ nào.</li>}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------ UC24.3
function Proofread() {
  const [text, setText] = useState("");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      setRes(await api.post("/admin/content/assist/proofread", { text }));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="panel space-y-3 p-4">
        <textarea lang="ja" className={`${inputCls} min-h-56 font-jp`} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Dán đoạn tiếng Nhật cần rà soát…" />
        <button className={btnCls} disabled={busy || !text.trim()} onClick={run}>
          {busy ? "Đang rà soát…" : "Rà soát"}
        </button>
      </div>
      <div className="space-y-3">
        <Source res={res} />
        {res && !res.issues.length && (
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-ok">
            <ClipboardCheck size={16} /> Không thấy lỗi nào.
          </p>
        )}
        <ul className="space-y-2">
          {res?.issues.map((x, i) => (
            <li key={i} className="panel p-3 text-sm">
              <p className="flex items-center justify-between gap-2">
                <span className={`font-semibold ${x.severity === "error" ? "text-err" : "text-n3"}`}>{x.issue}</span>
                <span className="text-[0.65rem] text-muted uppercase">{x.source === "ai" ? "AI" : "Quy tắc"}</span>
              </p>
              <p lang="ja" className="mt-1 rounded bg-surface-2 px-2 py-1 font-jp">{x.excerpt}</p>
              <p className="mt-1 text-muted">{x.suggestion}</p>
            </li>
          ))}
        </ul>
        {res?.corrected && (
          <div className="panel p-4">
            <p className="text-xs font-semibold text-muted">Bản đã sửa (AI)</p>
            <p lang="ja" className="mt-1 font-jp whitespace-pre-wrap">{res.corrected}</p>
          </div>
        )}
      </div>
    </div>
  );
}

const TABS = [
  ["questions", "Câu hỏi từ bài đọc", FileQuestion],
  ["examples", "Câu ví dụ", MessageSquareQuote],
  ["proofread", "Rà soát", SpellCheck2],
];

export default function AssistantPage() {
  const { canEdit } = useRoles();
  const [tab, setTab] = useState("questions");
  return (
    <AdminShell title="Trợ lý soạn bài">
      {!canEdit ? (
        <NeedRole text="Trang này dành cho Biên tập viên và Super Admin." />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-1 rounded-full bg-surface-2 p-1 sm:w-fit" role="tablist">
            {TABS.map(([key, label, icon]) => {
              const Icon = icon;
              return (
              <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`relative rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-150 ${tab === key ? "text-ink" : "text-muted hover:text-ink"}`}>
                {tab === key && <motion.span layoutId="assist-tab" className="absolute inset-0 rounded-full bg-surface shadow-[var(--shadow-sm)]" transition={SPRING_TAB} />}
                <span className="relative inline-flex items-center gap-1.5">
                  <Icon size={15} /> {label}
                </span>
              </button>
              );
            })}
          </div>
          {tab === "questions" && <Questions />}
          {tab === "examples" && <Examples />}
          {tab === "proofread" && <Proofread />}
        </>
      )}
    </AdminShell>
  );
}
