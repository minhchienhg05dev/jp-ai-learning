// Chuẩn bị một lượt luyện: chọn nhóm chữ, chọn chế độ, chọn số câu, rồi xuất phát.
import { motion } from "motion/react";
import { Hourglass, Play } from "lucide-react";
import BackBar, { Crumb } from "../../components/BackButton";
import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { LINES, lineColor } from "../../components/transit";
import { KANJI_CHUNK, LEVELS, VOCAB_CHUNK, chunk, loadKanji, loadVocab } from "./data";
import { DOJO_MODES, DOJO_NAMES, MODES, MODE_EXAMPLES } from "./engine";
import { KANA, KANA_ROWS } from "./kana";
import { isLearned, useProgress } from "./progress";
import { KanaRowButton, MODE_ICONS } from "./ui";

export const SLUG_TO_DOJO = { kana: "kana", kanji: "kanji", "tu-vung": "vocab" };
const LENGTHS = [10, 20, 30, 50];
const memoryKey = (dojo) => `jp_practice_setup_${dojo}`;

function loadSetup(dojo) {
  try {
    return JSON.parse(localStorage.getItem(memoryKey(dojo)) || "null");
  } catch {
    return null;
  }
}

function KanaPicker({ selected, toggle, setMany, stats }) {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {Object.values(KANA).map((script, si) => (
        <div key={script.id}>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold">
              {script.name}{" "}
              <span className="font-jp text-base font-normal text-muted" lang="ja">
                {script.jp}
              </span>
            </h2>
            <button
              type="button"
              className="text-sm font-medium text-brand hover:underline"
              onClick={() => {
                const ids = script.sections[0].rows.map((r) => r.id);
                const all = ids.every((id) => selected.includes(id));
                setMany(ids, !all);
              }}
            >
              Chọn cả hàng cơ bản
            </button>
          </div>
          {script.sections.map((sec) => (
            <div key={sec.id} className="mb-4">
              <p className="mb-1.5 text-sm font-medium text-muted">{sec.name}</p>
              <div className="grid gap-1">
                {sec.rows.map((row) => (
                  <KanaRowButton
                    key={row.id}
                    row={row}
                    selected={selected.includes(row.id)}
                    onToggle={() => toggle(row.id)}
                    stats={stats}
                    color={si === 0 ? "var(--color-n5)" : "var(--color-n4)"}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function GroupPicker({ dojo, selected, toggle, setMany, stats }) {
  const [level, setLevel] = useState(() => selected[0]?.split("-")[0] || "N5");
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setGroups(null);
    const loader = dojo === "kanji" ? loadKanji : loadVocab;
    loader(level)
      .then((items) => setGroups(chunk(items, dojo === "kanji" ? KANJI_CHUNK : VOCAB_CHUNK)))
      .catch((e) => setError(e.message));
  }, [dojo, level]);

  const color = lineColor(level);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-line bg-surface p-1" role="tablist" aria-label="Cấp độ">
          {LEVELS.map((lv) => (
            <button
              key={lv}
              role="tab"
              aria-selected={lv === level}
              onClick={() => setLevel(lv)}
              className="relative rounded-lg px-4 py-1.5 font-semibold"
            >
              {lv === level && (
                <motion.span layoutId="level-tab" className="absolute inset-0 rounded-lg" style={{ background: lineColor(lv) }} />
              )}
              <span className={`relative ${lv === level ? "text-on-line" : ""}`}>
                {lv} <span className="hidden font-normal sm:inline">{LINES[lv].sub}</span>
              </span>
            </button>
          ))}
        </div>
        {groups && (
          <button
            type="button"
            className="text-sm font-medium text-brand hover:underline"
            onClick={() => {
              const ids = groups.map((g) => g.id);
              setMany(ids, !ids.every((id) => selected.includes(id)));
            }}
          >
            Chọn cả {level}
          </button>
        )}
      </div>
      {error && <p className="mt-4 text-err">{error}</p>}
      {!groups && !error && <p className="mt-6 text-muted">Đang tải danh sách...</p>}
      {groups && (
        <div className={`mt-4 grid gap-2 ${dojo === "kanji" ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
          {groups.map((g, i) => {
            const on = selected.includes(g.id);
            const learned = g.items.filter((x) => isLearned(stats[x.key])).length;
            return (
              <motion.button
                key={g.id}
                type="button"
                onClick={() => toggle(g.id)}
                aria-pressed={on}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.015, 0.3) }}
                className={`rounded-xl border-2 p-3 text-left transition-colors active:scale-[0.98] ${
                  on ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-muted"
                }`}
              >
                <span className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold">
                    {g.from} - {g.to}
                  </span>
                  <span className="text-muted tabular-nums">
                    {learned}/{g.items.length}
                  </span>
                </span>
                <span className="mt-1 block truncate font-jp text-lg" lang="ja">
                  {g.items
                    .slice(0, dojo === "kanji" ? 10 : 4)
                    .map((x) => x.jp)
                    .join(dojo === "kanji" ? "" : "、")}
                </span>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line/70">
                  <span className="block h-full rounded-full" style={{ width: `${(learned / g.items.length) * 100}%`, background: color }} />
                </span>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SetupPage({ slug }) {
  const dojo = SLUG_TO_DOJO[slug];
  const navigate = useNavigate();
  const { user } = useAuth();
  const p = useProgress(user?.id);
  const saved = useMemo(() => (dojo ? loadSetup(dojo) : null), [dojo]);
  const [selected, setSelected] = useState(() => saved?.groups || (dojo === "kana" ? ["h-a", "h-ka"] : dojo ? ["N5-1"] : []));
  const [mode, setMode] = useState(() => saved?.mode || "pick");
  const [length, setLength] = useState(() => saved?.length || 20);
  const [timed, setTimed] = useState(() => Boolean(saved?.timed));

  if (!dojo) return <Navigate to="/luyen-tap" replace />;

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const setMany = (ids, on) => setSelected((s) => (on ? [...new Set([...s, ...ids])] : s.filter((x) => !ids.includes(x))));
  const count =
    dojo === "kana"
      ? selected.reduce((n, id) => n + (KANA_ROWS[id]?.items.length || 0), 0)
      : selected.length * (dojo === "kanji" ? KANJI_CHUNK : VOCAB_CHUNK);

  const start = () => {
    const setup = { groups: selected, mode, length, timed };
    try {
      localStorage.setItem(memoryKey(dojo), JSON.stringify(setup));
    } catch {
      /* không lưu được thì thôi */
    }
    const q = new URLSearchParams({ mode, g: selected.join(","), n: String(timed ? 0 : length), t: timed ? "60" : "0" });
    navigate(`/luyen-tap/${slug}/choi?${q}`);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <BackBar to="/luyen-tap">
        <Crumb>
          <Link to="/luyen-tap" className="hover:text-brand">
            Luyện tập
          </Link>
        </Crumb>
        <Crumb last>{DOJO_NAMES[dojo]}</Crumb>
      </BackBar>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">Luyện {DOJO_NAMES[dojo]}</h1>
      <p className="mt-1 text-muted">
        {dojo === "kana"
          ? "Bấm vào từng hàng để chọn. Ô càng đậm màu là chữ bạn càng thuộc."
          : "Chọn một hoặc nhiều nhóm. Số bên phải là số mục đã thuộc."}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div>
          {dojo === "kana" ? (
            <KanaPicker selected={selected} toggle={toggle} setMany={setMany} stats={p.items} />
          ) : (
            <GroupPicker dojo={dojo} selected={selected} toggle={toggle} setMany={setMany} stats={p.items} />
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="panel p-5">
            <h2 className="font-bold">Cách chơi</h2>
            <div className="mt-3 grid gap-2" role="radiogroup" aria-label="Chế độ">
              {DOJO_MODES[dojo].map((m) => {
                const Icon = MODE_ICONS[m];
                const [from, to] = MODE_EXAMPLES[dojo][m];
                const on = mode === m;
                return (
                  <button
                    key={m}
                    role="radio"
                    aria-checked={on}
                    onClick={() => setMode(m)}
                    className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left transition-colors ${
                      on ? "border-brand bg-brand-soft" : "border-line hover:border-muted"
                    }`}
                  >
                    <Icon size={20} className={on ? "text-brand" : "text-muted"} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{MODES[m].name}</span>
                      <span className="block truncate text-sm text-muted">
                        <span className="font-jp" lang="ja">
                          {from}
                        </span>
                        , {to}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <h2 className="mt-6 font-bold">Độ dài</h2>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {LENGTHS.map((n) => (
                <button
                  key={n}
                  onClick={() => {
                    setLength(n);
                    setTimed(false);
                  }}
                  className={`rounded-lg border-2 py-2 font-semibold tabular-nums ${
                    !timed && length === n ? "border-brand bg-brand-soft" : "border-line hover:border-muted"
                  }`}
                  aria-pressed={!timed && length === n}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              onClick={() => setTimed((t) => !t)}
              aria-pressed={timed}
              className={`mt-2 flex w-full items-center justify-center gap-2 rounded-lg border-2 py-2 font-semibold ${
                timed ? "border-brand bg-brand-soft" : "border-line hover:border-muted"
              }`}
            >
              <Hourglass size={17} /> Thử thách 60 giây
            </button>

            <button onClick={start} disabled={!selected.length} className="btn btn-primary mt-6 w-full py-3.5 text-base">
              <Play size={18} fill="currentColor" /> Xuất phát
            </button>
            <p className="mt-2 text-center text-sm text-muted">
              {selected.length ? `Đã chọn khoảng ${count} ${dojo === "vocab" ? "từ" : "chữ"}` : "Chọn ít nhất một nhóm"}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

// Đổi phòng luyện thì dựng lại trang để nạp lựa chọn đã lưu của phòng đó
export default function SetupRoute() {
  const { dojo } = useParams();
  return <SetupPage key={dojo} slug={dojo} />;
}
