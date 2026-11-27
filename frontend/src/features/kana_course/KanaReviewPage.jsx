// Chữ cần ôn của chặng chữ cái - Phụ trách: Chiến.
// Danh sách riêng của chặng chữ cái (bảng kana_progress), tách khỏi sổ tay lỗi sai và lịch ôn tập của bài thường.
// Chữ trả lời sai trong bài học vào đây; luyện đúng ở trang này thì chữ được hẹn ôn lại sau 1, 3, 7, 14, 30 ngày.
import { ChevronRight, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { refresh, useApi } from "../../lib/cache";
import { PageState } from "../learning/LessonShell";
import { allItems } from "./data";
import { KanaQuiz } from "./KanaLessonPage";
import { postKanaAnswers } from "./useKanaLesson";

const MAX_PER_ROUND = 20;

function Stat({ label, value, note }) {
  return (
    <div className="panel p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="text-3xl font-bold tabular-nums">{value}</p>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  );
}

export default function KanaReviewPage() {
  const { data, error, loading } = useApi("/kana/review");
  const [round, setRound] = useState(0); // 0: chưa luyện; > 0: đang luyện lượt thứ round
  const [result, setResult] = useState(null);
  const byKana = useMemo(() => Object.fromEntries(allItems().map((it) => [it.k, it])), []);

  if (loading || error) return <PageState loading={loading} error={error} />;

  const due = data.due.filter((d) => byKana[d.kana]);
  const items = due.slice(0, MAX_PER_ROUND).map((d) => byKana[d.kana]);
  const practising = round > 0 && !result;

  const done = async (results) => {
    await postKanaAnswers(results, { review: true });
    refresh("/kana/review");
    const right = results.filter((r) => r.correct).length;
    setResult({ right, total: results.length, wrong: [...new Set(results.filter((r) => !r.correct).map((r) => r.kana))] });
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <BackBar to="/hoc" className="mb-5">
        <Crumb>
          <Link to="/hoc" className="hover:text-brand">
            Lộ trình của tôi
          </Link>
        </Crumb>
        <Crumb last>Chữ cần ôn</Crumb>
      </BackBar>
      <h1 className="text-2xl font-bold">Chữ cần ôn</h1>
      <p className="mt-1 text-muted">
        Chữ Hiragana, Katakana bạn trả lời sai trong bài học, và chữ đã tới hạn ôn lại. Trả lời đúng ở đây thì chữ được hẹn ôn lại sau
        vài ngày, mỗi lần đúng thì giãn thêm.
      </p>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <Stat label="Đã gặp" value={data.stats.seen} note="chữ" />
        <Stat label="Đã thuộc" value={data.stats.mastered} note="đúng 3 lần ôn liền" />
        <Stat label="Đang yếu" value={data.stats.weak} note="vừa trả lời sai" />
      </div>

      {practising && (
        <div className="mt-6">
          <KanaQuiz key={round} items={items} mode="practice" onDone={done} />
        </div>
      )}

      {result && (
        <div className="panel mt-6 p-5 text-center sm:p-6" aria-live="polite">
          <p className="text-sm font-semibold text-ok">Xong lượt ôn</p>
          <p className="mt-1 text-4xl font-extrabold tabular-nums">
            {result.right}/{result.total}
          </p>
          <p className="mt-1 text-muted">câu đúng ngay lần đầu</p>
          {result.wrong.length > 0 && (
            <p className="mt-3">
              Còn nhầm:{" "}
              <span className="font-jp text-2xl tracking-widest" lang="ja">
                {result.wrong.join(" ")}
              </span>
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {due.length > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setResult(null);
                  setRound((r) => r + 1);
                }}
              >
                <RotateCcw size={18} /> Ôn tiếp {Math.min(due.length, MAX_PER_ROUND)} chữ
              </button>
            )}
            <Link to="/hoc" className="btn btn-ghost">
              Về lộ trình
            </Link>
          </div>
        </div>
      )}

      {!practising && !result && (
        <div className="panel mt-6 p-5 sm:p-6">
          {data.stats.seen === 0 ? (
            <>
              <p>Bạn chưa học chữ nào. Học bài chữ cái đầu tiên rồi quay lại đây nhé.</p>
              <Link to="/hoc" className="btn btn-primary mt-4">
                Về lộ trình <ChevronRight size={18} />
              </Link>
            </>
          ) : due.length === 0 ? (
            <>
              <p className="font-medium">Không có chữ nào cần ôn lúc này.</p>
              <p className="mt-1 text-sm text-muted">Chữ đến hạn ôn lại sẽ tự hiện ở đây.</p>
              <Link to="/hoc" className="btn btn-ghost mt-4">
                Về lộ trình
              </Link>
            </>
          ) : (
            <>
              <p className="font-medium">{due.length} chữ cần ôn, chữ hay nhầm xếp trước</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {due.map((d) => (
                  <li key={d.kana} className="flex items-baseline gap-1.5 rounded-lg bg-surface-2 px-3 py-1.5">
                    <span className="font-jp text-2xl" lang="ja">
                      {d.kana}
                    </span>
                    {d.wrong > 0 && <span className="text-xs text-err">sai {d.wrong}</span>}
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn-primary mt-5" onClick={() => setRound(1)}>
                Ôn {items.length} chữ <ChevronRight size={18} />
              </button>
              {due.length > MAX_PER_ROUND && <p className="mt-2 text-sm text-muted">Mỗi lượt ôn tối đa {MAX_PER_ROUND} chữ.</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
}
