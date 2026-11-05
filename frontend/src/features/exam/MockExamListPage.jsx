// Thi thử JLPT (UC13): danh sách đề, cấu trúc, điểm cao nhất, lịch sử; làm tiếp bài đang dở.
import { motion } from "motion/react";
import { Clock, FileText, History, Play, RotateCcw, Trophy } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { Stagger, TiltCard, staggerItem } from "../../components/fx";
import { LineMark, lineColor } from "../../components/transit";
import { api } from "../../lib/api";
import { useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";
import { PageState } from "../learning/LessonShell";

export default function MockExamListPage() {
  const { data, error, loading } = useApi("/exam/mock");
  const navigate = useNavigate();
  const [busy, setBusy] = useState("");
  if (loading || error) return <PageState loading={loading} error={error} />;

  const start = async (exam) => {
    setBusy(exam.id);
    try {
      const v = await api.post(`/exam/mock/${exam.id}/start`);
      navigate(`/thi-thu/lam/${v.attempt_id}`);
    } catch (e) {
      toast.error(e.message);
      setBusy("");
    }
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-8">
      <BackBar className="mb-5">
        <Crumb last>Thi thử JLPT</Crumb>
      </BackBar>
      <h1 className="text-3xl font-extrabold tracking-tight">Thi thử JLPT</h1>
      <p className="mt-1 max-w-prose text-muted">
        Đề bốc ngẫu nhiên từ ngân hàng câu hỏi đã kiểm duyệt theo đúng ma trận từng phần. Đồng hồ chạy trên máy chủ, đáp án được lưu mỗi lần bạn chọn; hết giờ bài tự nộp.
      </p>
      {data.length === 0 && <p className="panel mt-6 p-6 text-center text-muted">Chưa có đề thi thử nào được xuất bản.</p>}
      <Stagger className="mt-6 grid gap-4 md:grid-cols-2">
        {data.map((e) => (
          <motion.div key={e.id} variants={staggerItem}>
            <TiltCard className="h-full rounded-2xl" max={3}>
              <div className="panel relative flex h-full flex-col overflow-hidden p-6">
                <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: lineColor(e.level) }} />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <LineMark level={e.level} />
                    <h2 className="mt-2 text-xl font-bold">{e.title}</h2>
                  </div>
                  {e.best_score != null && (
                    <span className="text-right">
                      <Trophy size={18} className="ml-auto text-brand" />
                      <span className="block text-2xl font-extrabold tabular-nums">{e.best_score}</span>
                      <span className="text-xs text-muted">điểm cao nhất</span>
                    </span>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-3 text-sm text-muted">
                  <span className="inline-flex items-center gap-1"><Clock size={15} /> {e.duration_min} phút</span>
                  <span className="inline-flex items-center gap-1"><FileText size={15} /> {e.questions} câu</span>
                  <span>Đỗ từ {e.pass_score}/180</span>
                </div>
                <ul className="mt-4 space-y-1.5">
                  {e.sections.map((s) => (
                    <li key={s.key} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-sm">
                      <span>{s.title}</span>
                      <span className="tabular-nums text-muted">{s.count} câu</span>
                    </li>
                  ))}
                </ul>
                {e.history.length > 0 && (
                  <div className="mt-4">
                    <p className="flex items-center gap-1 text-sm font-semibold"><History size={15} /> Lần thi gần đây</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {e.history.map((h) => (
                        <button key={h.id} onClick={() => navigate(`/thi-thu/lam/${h.id}`)} className={`rounded-lg border px-2.5 py-1 text-sm tabular-nums hover:border-brand ${h.passed ? "border-ok/50 text-ok" : "border-err/40 text-err"}`}>
                          {h.total}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-auto pt-6">
                  <button className="btn btn-primary w-full justify-center py-3" disabled={!!busy} onClick={() => start(e)}>
                    {e.running_attempt ? <><RotateCcw size={16} /> Làm tiếp bài đang dở</> : <><Play size={16} /> {busy === e.id ? "Đang bốc đề..." : "Vào phòng thi"}</>}
                  </button>
                </div>
              </div>
            </TiltCard>
          </motion.div>
        ))}
      </Stagger>
    </section>
  );
}
