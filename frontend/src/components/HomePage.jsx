// Trang chủ. Phụ trách: Long.
// Mở đầu bằng biển tên ga (駅名標): ga xuất phát "日本語", ga kế tiếp là tuyến N5.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { api } from "../lib/api";
import { LINES, LineMark, lineColor } from "./transit";

function StationSign({ startTo }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="px-6 pt-8 pb-6 text-center sm:px-10">
        <p className="font-jp text-base tracking-[0.4em] text-muted" lang="ja">
          にほんご
        </p>
        <p className="mt-1 font-jp text-[clamp(4.5rem,13vw,8.5rem)] leading-none font-bold tracking-[0.14em]" lang="ja">
          日本語
        </p>
        <p className="mt-4 text-2xl font-bold">Tiếng Nhật</p>
        <p className="text-sm text-muted">Nihongo</p>
      </div>
      <div className="h-3" style={{ background: lineColor("N5") }} />
      <div className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
        <span className="text-muted">Ga xuất phát</span>
        <Link to={startTo} className="font-semibold hover:underline" style={{ color: lineColor("N5") }}>
          N5 Nhập môn ▶
        </Link>
      </div>
    </div>
  );
}

export function RouteMap({ roadmaps }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {Object.entries(LINES).map(([level, line]) => {
        const r = roadmaps?.find((x) => x.level === level);
        const count = r?.lesson_count || 0;
        const stops = Math.max(count, 5);
        const body = (
          <div className="grid items-center gap-x-5 gap-y-3 px-5 py-4 sm:grid-cols-[13rem_1fr_8rem]">
            <div className="flex items-center gap-3">
              <LineMark level={level} />
              <div>
                <p className="font-semibold">{line.name}</p>
                <p className="text-sm text-muted">{line.sub}</p>
              </div>
            </div>
            <div className="flex items-center" aria-hidden="true">
              {Array.from({ length: stops }).map((_, i) => (
                <span key={i} className="flex flex-1 items-center last:flex-none">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border-[3px] bg-white"
                    style={{ borderColor: i < count ? line.color : "var(--color-line)" }}
                  />
                  {i < stops - 1 && (
                    <span
                      className="h-1 flex-1"
                      style={{
                        background: i < count - 1 ? line.color : "transparent",
                        borderTop: i < count - 1 ? "none" : "4px dotted var(--color-line)",
                      }}
                    />
                  )}
                </span>
              ))}
            </div>
            <p className="text-sm sm:text-right">
              {count > 0 ? <span className="font-medium">{count} ga đang chạy</span> : <span className="text-muted">Đang xây dựng</span>}
            </p>
          </div>
        );
        return (
          <li key={level}>
            {r ? (
              <Link to={`/lo-trinh/${r.code}`} className="block hover:bg-platform">
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}

const LESSON_STOPS = [
  { title: "Từ vựng", text: "Thẻ lật có furigana, Hán Việt và phát âm." },
  { title: "Kanji", text: "Âm On, âm Kun, bộ thủ, số nét và từ ghép." },
  { title: "Ngữ pháp", text: "Mỗi mẫu câu có ít nhất ba ví dụ song ngữ." },
  { title: "Kiểm tra", text: "Sai câu nào có giải thích từng phương án, hỏi thêm AI." },
  { title: "Ga tiếp theo", text: "Đúng từ 80% thì bài sau mở khoá." },
];

function LessonRoute() {
  return (
    <ol className="grid gap-6 sm:grid-cols-5 sm:gap-0">
      {LESSON_STOPS.map((s, i) => (
        <li key={s.title} className="relative flex gap-3 sm:block sm:pr-4">
          <div className="flex items-center sm:mb-3" aria-hidden="true">
            <span
              className="relative z-10 h-5 w-5 shrink-0 rounded-full border-[4px] bg-white"
              style={{ borderColor: lineColor("N5"), background: i === LESSON_STOPS.length - 1 ? lineColor("N5") : "white" }}
            />
            {i < LESSON_STOPS.length - 1 && <span className="hidden h-1.5 flex-1 sm:block" style={{ background: lineColor("N5") }} />}
          </div>
          <div>
            <p className="font-semibold">{s.title}</p>
            <p className="mt-1 text-sm text-muted">{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function HomePage() {
  const { isLoggedIn } = useAuth();
  const [roadmaps, setRoadmaps] = useState(null);

  useEffect(() => {
    api.get("/catalog/roadmaps").then(setRoadmaps).catch(() => setRoadmaps([]));
  }, []);

  const n5 = roadmaps?.find((r) => r.level === "N5");
  const n5Link = n5 ? `/lo-trinh/${n5.code}` : "/lo-trinh";

  return (
    <>
      <section className="border-b border-line bg-platform">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-[1.25fr_1fr] md:py-16">
          <StationSign startTo={n5Link} />
          <div>
            <h1 className="text-3xl leading-tight font-bold sm:text-4xl">Học tiếng Nhật theo từng ga, từ N5 đến N1</h1>
            <p className="mt-4 max-w-prose text-lg text-ink/80">
              Mỗi bài là một ga trên tuyến JLPT. Học xong từ vựng, Kanji, ngữ pháp và qua bài kiểm tra thì ga tiếp theo mở. Câu nào làm
              sai được giải thích từng phương án, và bạn có thể hỏi thêm AI.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to={isLoggedIn ? "/hoc" : "/dang-ky"}
                className="rounded-lg bg-brand px-5 py-3 font-semibold text-white hover:bg-brand/90"
              >
                {isLoggedIn ? "Học tiếp" : "Bắt đầu học N5"}
              </Link>
              <Link to={n5Link} className="rounded-lg border-2 border-brand px-5 py-2.5 font-semibold text-brand hover:bg-brand-soft">
                Học thử bài 1
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted">Miễn phí. Học thử không cần tài khoản.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold">Năm tuyến theo cấp độ JLPT</h2>
        <p className="mt-1 text-muted">Mỗi chấm là một bài. Tuyến đang xây dựng sẽ mở dần trong các đợt cập nhật.</p>
        <div className="mt-6">
          <RouteMap roadmaps={roadmaps} />
        </div>
      </section>

      <section className="border-t border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold">Đi qua một ga</h2>
          <p className="mt-1 text-muted">Thứ tự học trong mỗi bài.</p>
          <div className="mt-8">
            <LessonRoute />
          </div>
        </div>
      </section>
    </>
  );
}
