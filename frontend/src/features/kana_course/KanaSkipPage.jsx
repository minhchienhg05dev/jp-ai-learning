// Test bỏ qua chặng chữ cái - Phụ trách: Chiến.
// Cho người đã đọc được Hiragana và Katakana: 30 câu trộn đều hai bảng chữ, không hỏi lại câu sai.
// Đúng từ 90% thì backend đánh dấu hoàn thành cả 10 bài chữ cái và mở bài đầu tiên của tuyến ngữ pháp.
import { ChevronRight, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BackBar, { Crumb } from "../../components/BackButton";
import { api } from "../../lib/api";
import { celebrate } from "../../lib/celebrate";
import { invalidate, refresh } from "../../lib/cache";
import { sound } from "../../lib/sound";
import { KanaQuiz } from "./KanaLessonPage";
import { postKanaAnswers } from "./useKanaLesson";

const COUNT = 30;
const NEED = 0.9;

function Result({ res, onRetry }) {
  useEffect(() => {
    if (res.passed) {
      sound.arrive();
      celebrate(1.4);
    }
  }, [res.passed]);
  return (
    <div className="panel p-5 text-center sm:p-8" aria-live="polite">
      <p className="text-sm font-semibold" style={{ color: res.passed ? "var(--ok)" : "var(--err)" }}>
        {res.passed ? "Bạn đã qua chặng chữ cái!" : "Chưa đạt"}
      </p>
      <p className="mt-1 text-6xl font-extrabold tabular-nums">{Math.round(res.ratio * 100)}%</p>
      <p className="mt-2 text-muted">
        Đúng {res.correct}/{res.total} câu · cần từ {Math.round(NEED * 100)}%
      </p>
      {res.passed ? (
        <p className="mt-3">Các bài chữ cái đã được đánh dấu hoàn thành. Bạn có thể học ngay bài ngữ pháp đầu tiên.</p>
      ) : (
        <p className="mt-3">Không sao, học theo từng bài chữ cái sẽ chắc hơn. Bạn cũng có thể làm lại test với bộ câu hỏi mới.</p>
      )}
      {res.wrong.length > 0 && (
        <div className="mt-5">
          <p className="text-sm font-medium">Chữ bạn đã nhầm (đã thêm vào Chữ cần ôn)</p>
          <p className="mt-1 font-jp text-2xl tracking-widest" lang="ja">
            {res.wrong.join(" ")}
          </p>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {res.passed ? (
          <Link to="/hoc" className="btn btn-primary">
            Vào lộ trình <ChevronRight size={18} />
          </Link>
        ) : (
          <>
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              <RotateCcw size={18} /> Làm lại test
            </button>
            <Link to="/hoc" className="btn btn-ghost">
              Học từng bài
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function KanaSkipPage() {
  const [round, setRound] = useState(0); // 0: màn giới thiệu; > 0: đang làm lần thứ round
  const [done, setDone] = useState(null); // kết quả 30 câu vừa làm, giữ lại để nộp lại khi lỗi mạng
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [res, setRes] = useState(null);

  const submit = async (results) => {
    const correct = results.filter((r) => r.correct).length;
    setBusy(true);
    setError(null);
    try {
      const out = await api.post("/kana/skip", { correct, total: results.length });
      if (out.passed) {
        refresh("/learning/my-roadmap");
        invalidate("/kana/lessons/");
      }
      const wrong = [...new Set(results.filter((r) => !r.correct).map((r) => r.kana))];
      setRes({ ...out, correct, total: results.length, wrong });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e.message || "Không nộp được bài");
    } finally {
      setBusy(false);
    }
  };

  const finish = (results) => {
    setDone(results);
    postKanaAnswers(results);
    submit(results);
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <BackBar to="/hoc" className="mb-5">
        <Crumb>
          <Link to="/hoc" className="hover:text-brand">
            Lộ trình của tôi
          </Link>
        </Crumb>
        <Crumb last>Test bỏ qua chặng chữ cái</Crumb>
      </BackBar>
      <h1 className="text-2xl font-bold">Đã biết chữ? Làm test bỏ qua</h1>

      {round === 0 && (
        <div className="panel mt-5 p-5 sm:p-6">
          <p>
            Nếu bạn đã đọc được Hiragana và Katakana, làm bài test này để bỏ qua 10 bài chữ cái và vào thẳng tuyến ngữ pháp N5.
          </p>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>{COUNT} câu trộn đều hai bảng chữ: nhìn chữ chọn cách đọc, nghe chọn chữ, nhìn cách đọc chọn chữ.</li>
            <li>Có cả âm đục, âm ghép và âm mượn của Katakana.</li>
            <li>Câu sai không được hỏi lại. Đúng từ {Math.round(NEED * 100)}% ({Math.ceil(COUNT * NEED)} câu) thì qua.</li>
            <li>Chưa đạt cũng không mất gì: chữ nhầm được đưa vào “Chữ cần ôn”, bạn học tiếp từng bài như bình thường.</li>
          </ul>
          <button type="button" className="btn btn-primary mt-5" onClick={() => setRound(1)}>
            Bắt đầu <ChevronRight size={18} />
          </button>
        </div>
      )}

      {round > 0 && !done && (
        <div className="mt-5">
          <KanaQuiz key={round} count={COUNT} mode="test" onDone={finish} />
        </div>
      )}

      {done && !res && (
        <div className="panel mt-5 p-5 text-center sm:p-6" aria-live="polite">
          {busy || !error ? (
            <p className="text-muted">Đang chấm bài...</p>
          ) : (
            <>
              <p className="font-medium text-err">Chưa nộp được bài: {error}</p>
              <p className="mt-1 text-sm text-muted">Bài làm vẫn được giữ nguyên, bạn bấm nộp lại là được.</p>
              <button type="button" className="btn btn-primary mt-4" onClick={() => submit(done)}>
                <RotateCcw size={18} /> Nộp lại
              </button>
            </>
          )}
        </div>
      )}

      {res && (
        <div className="mt-5">
          <Result
            res={res}
            onRetry={() => {
              setRes(null);
              setDone(null);
              setRound((r) => r + 1);
            }}
          />
        </div>
      )}
    </section>
  );
}
