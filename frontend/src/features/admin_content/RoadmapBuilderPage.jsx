// Thiết kế lộ trình (UC27): chọn / tạo lộ trình, thêm chặng, kéo thả bài vào chặng, đổi thứ tự, xuất bản.
// BR07: ngưỡng qua chặng 60 - 100%. BR08: tối đa 5 bài mỗi chặng. Bài phải cùng cấp với lộ trình.
// Kéo thả bằng chuột; trên điện thoại / bàn phím dùng menu "Chuyển đến" và nút lên / xuống.
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowUp, GripVertical, Plus, Rocket, RotateCcw, Save, Search, Trash2, TrainFront } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { LINE_COLORS } from "../../brand";
import { api } from "../../lib/api";
import { refresh, useApi } from "../../lib/cache";
import { toast } from "../../lib/toast";
import { PageState } from "../learning/LessonShell";
import AdminShell, { StatusBadge, btnCls, btnGhostCls, inputCls, useRoles } from "./adminUi";

const POOL = "__pool__";
const lineColor = (level) => LINE_COLORS.find((c) => c.level === level)?.hex || "var(--brand)";

function toLayout(r) {
  return r.milestones.map((m) => ({ ...m, lessons: [...m.lessons] }));
}
const sig = (layout) => JSON.stringify(layout.map((m) => [m.id, m.lessons.map((l) => l.id)]));

export default function RoadmapBuilderPage() {
  const { canEdit, canReview } = useRoles();
  const { data, error, loading } = useApi("/admin/content/roadmaps");
  const [code, setCode] = useState(null);
  const [creating, setCreating] = useState(false);
  const roadmap = data?.roadmaps.find((r) => r.code === code) || data?.roadmaps[0];

  const actions = canEdit && (
    <button className={`${btnGhostCls} inline-flex items-center gap-1.5`} onClick={() => setCreating((v) => !v)}>
      <Plus size={15} /> Lộ trình mới
    </button>
  );

  return (
    <AdminShell title="Thiết kế lộ trình" actions={actions}>
      <AnimatePresence>{creating && <CreateForm onDone={(c) => (setCreating(false), c && setCode(c))} />}</AnimatePresence>
      {!data ? (
        <PageState loading={loading} error={error} />
      ) : !roadmap ? (
        <p className="text-muted">Chưa có lộ trình nào.</p>
      ) : (
        <>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {data.roadmaps.map((r) => (
              <button
                key={r.id}
                onClick={() => setCode(r.code)}
                className={`relative shrink-0 rounded-xl border px-4 py-2 text-left text-sm transition ${r.id === roadmap.id ? "border-brand bg-brand/5" : "border-line hover:border-brand/50"}`}
              >
                <span className="block font-semibold">{r.title}</span>
                <span className="flex items-center gap-2 text-xs text-muted">
                  {r.level} · {r.milestones.length} chặng <StatusBadge status={r.status} />
                </span>
              </button>
            ))}
          </div>
          <Editor key={roadmap.id + roadmap.milestones.length} roadmap={roadmap} pool={data.unassigned} max={data.max_lessons} canEdit={canEdit} canReview={canReview} />
        </>
      )}
    </AdminShell>
  );
}

// ------------------------------------------------------------ tạo lộ trình
function CreateForm({ onDone }) {
  const [f, setF] = useState({ code: "", title: "", level: "N5", estimated_weeks: 12, description: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post("/admin/content/roadmaps", { ...f, estimated_weeks: Number(f.estimated_weeks) || null, description: f.description || null });
      toast("Đã tạo lộ trình nháp");
      refresh("/admin/content/roadmaps");
      onDone(r.code);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} onSubmit={submit} className="mb-4 overflow-hidden">
      <div className="panel grid gap-3 p-4 sm:grid-cols-[1fr_2fr_auto_auto]">
        <input required value={f.code} onChange={set("code")} placeholder="Mã, ví dụ ROADMAP_N5_NHANH" className={`${inputCls} uppercase`} />
        <input required minLength={3} value={f.title} onChange={set("title")} placeholder="Tên lộ trình" className={inputCls} />
        <select value={f.level} onChange={set("level")} className={inputCls}>
          {["N5", "N4", "N3", "N2", "N1"].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <input type="number" min={1} max={104} value={f.estimated_weeks} onChange={set("estimated_weeks")} className={`${inputCls} w-24`} title="Số tuần dự kiến" />
        <input value={f.description} onChange={set("description")} placeholder="Mô tả ngắn (không bắt buộc)" className={`${inputCls} sm:col-span-3`} />
        <div className="flex gap-2">
          <button className={btnCls} disabled={busy}>Tạo</button>
          <button type="button" className={btnGhostCls} onClick={() => onDone(null)}>Huỷ</button>
        </div>
      </div>
    </motion.form>
  );
}

// ------------------------------------------------------------ trình chỉnh
function Editor({ roadmap, pool: allPool, max, canEdit, canReview }) {
  const [layout, setLayout] = useState(() => toLayout(roadmap));
  const [saved, setSaved] = useState(() => sig(toLayout(roadmap)));
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  useEffect(() => {
    const l = toLayout(roadmap);
    setLayout(l);
    setSaved(sig(l));
  }, [roadmap]);

  const inLayout = new Set(layout.flatMap((m) => m.lessons.map((l) => l.id)));
  const removed = roadmap.milestones.flatMap((m) => m.lessons).filter((l) => !inLayout.has(l.id));
  const pool = [...removed, ...allPool.filter((l) => l.level === roadmap.level && !inLayout.has(l.id))].filter(
    (l) => !filter || `${l.code} ${l.title}`.toLowerCase().includes(filter.toLowerCase()),
  );
  const dirty = sig(layout) !== saved;
  const overLimit = layout.some((m) => m.lessons.length > max);
  const lessonById = useMemo(() => Object.fromEntries([...roadmap.milestones.flatMap((m) => m.lessons), ...allPool].map((l) => [l.id, l])), [roadmap, allPool]);

  const move = (lessonId, to, beforeId = null) => {
    if (!canEdit) return;
    setLayout((cur) => {
      const next = cur.map((m) => ({ ...m, lessons: m.lessons.filter((l) => l.id !== lessonId) }));
      if (to === POOL) return next;
      const target = next.find((m) => m.id === to);
      const idx = beforeId ? target.lessons.findIndex((l) => l.id === beforeId) : -1;
      target.lessons.splice(idx < 0 ? target.lessons.length : idx, 0, lessonById[lessonId]);
      return next;
    });
  };
  const shift = (mid, lessonId, d) =>
    setLayout((cur) =>
      cur.map((m) => {
        if (m.id !== mid) return m;
        const a = [...m.lessons];
        const i = a.findIndex((l) => l.id === lessonId);
        const j = i + d;
        if (j < 0 || j >= a.length) return m;
        [a[i], a[j]] = [a[j], a[i]];
        return { ...m, lessons: a };
      }),
    );
  const shiftMs = (i, d) =>
    setLayout((cur) => {
      const a = [...cur];
      const j = i + d;
      if (j < 0 || j >= a.length) return cur;
      [a[i], a[j]] = [a[j], a[i]];
      return a;
    });

  const dropProps = (target) => ({
    onDragOver: (e) => {
      if (!drag) return;
      e.preventDefault();
      setOver(target);
    },
    onDragLeave: () => setOver((o) => (o === target ? null : o)),
    onDrop: (e) => {
      e.preventDefault();
      if (drag) move(drag, target);
      setDrag(null);
      setOver(null);
    },
  });

  const run = async (fn, msg) => {
    setBusy(true);
    try {
      await fn();
      if (msg) toast(msg);
      refresh("/admin/content/roadmaps");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  const saveLayout = () =>
    run(async () => {
      await api.put(`/admin/content/roadmaps/${roadmap.id}/layout`, { milestones: layout.map((m) => ({ id: m.id, lesson_ids: m.lessons.map((l) => l.id) })) });
      setSaved(sig(layout));
    }, "Đã lưu bố cục lộ trình");

  // hàm vẽ (không phải component lồng) để thẻ không bị dựng lại giữa lúc đang kéo
  const chip = (l, mid, i, n) => (
    <motion.li
      key={l.id}
      layout
      layoutId={l.id}
      draggable={canEdit}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        setDrag(l.id);
      }}
      onDragEnd={() => (setDrag(null), setOver(null))}
      onDragOver={(e) => drag && drag !== l.id && mid !== POOL && (e.preventDefault(), e.stopPropagation(), setOver(mid))}
      onDrop={(e) => {
        if (!drag || mid === POOL) return;
        e.preventDefault();
        e.stopPropagation();
        move(drag, mid, l.id);
        setDrag(null);
        setOver(null);
      }}
      className={`group flex items-center gap-2 rounded-lg border border-line bg-surface px-2 py-1.5 text-sm shadow-sm ${canEdit ? "cursor-grab active:cursor-grabbing" : ""} ${drag === l.id ? "opacity-40" : ""}`}
    >
      {canEdit && <GripVertical size={14} className="shrink-0 text-muted" />}
      <span className="shrink-0 font-mono text-xs text-muted">{l.code}</span>
      <span className="min-w-0 flex-1 truncate">{l.title}</span>
      <StatusBadge status={l.status} />
      {canEdit && (
        <span className="flex shrink-0 items-center gap-0.5 opacity-60 group-hover:opacity-100">
          {mid !== POOL && (
            <>
              <button className="rounded p-0.5 hover:bg-surface-2 disabled:opacity-20" disabled={i === 0} onClick={() => shift(mid, l.id, -1)} aria-label="Lên">
                <ArrowUp size={13} />
              </button>
              <button className="rounded p-0.5 hover:bg-surface-2 disabled:opacity-20" disabled={i === n - 1} onClick={() => shift(mid, l.id, 1)} aria-label="Xuống">
                <ArrowDown size={13} />
              </button>
            </>
          )}
          <select
            aria-label="Chuyển đến"
            value=""
            onChange={(e) => e.target.value && move(l.id, e.target.value)}
            className="w-6 cursor-pointer appearance-none rounded bg-transparent text-center text-xs hover:bg-surface-2"
            title="Chuyển đến chặng khác"
          >
            <option value="">⋯</option>
            {layout.map((m, k) => m.id !== mid && <option key={m.id} value={m.id}>Chặng {k + 1}: {m.title}</option>)}
            {mid !== POOL && <option value={POOL}>Bỏ khỏi lộ trình</option>}
          </select>
        </span>
      )}
    </motion.li>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div>
        <div className="panel mb-4 flex flex-wrap items-center gap-3 p-4">
          <TrainFront size={22} className="text-brand" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{roadmap.title}</p>
            <p className="text-xs text-muted">
              {roadmap.code} · {roadmap.level} · {roadmap.estimated_weeks ? `${roadmap.estimated_weeks} tuần` : "chưa đặt thời lượng"} · {layout.reduce((s, m) => s + m.lessons.length, 0)} bài
            </p>
          </div>
          {canReview && roadmap.status !== "published" && (
            <button className={`${btnCls} inline-flex items-center gap-1.5`} disabled={busy || dirty} title={dirty ? "Lưu bố cục trước" : ""} onClick={() => run(() => api.post(`/admin/content/roadmaps/${roadmap.id}/publish`), "Đã xuất bản lộ trình")}>
              <Rocket size={15} /> Xuất bản
            </button>
          )}
        </div>

        <ol className="relative space-y-4 pl-8">
          <span className="absolute bottom-6 left-3 top-6 w-1.5 rounded-full opacity-60" style={{ background: lineColor(roadmap.level) }} aria-hidden />
          <AnimatePresence initial={false}>
            {layout.map((m, i) => (
              <motion.li key={m.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="relative">
                <motion.span
                  layout
                  className="absolute -left-8 top-4 grid size-7 place-items-center rounded-full border-4 bg-surface text-xs font-black"
                  style={{ borderColor: lineColor(roadmap.level) }}
                >
                  {i + 1}
                </motion.span>
                <div
                  {...dropProps(m.id)}
                  className={`panel p-4 transition ${over === m.id ? "ring-2 ring-brand ring-offset-2 ring-offset-[var(--bg,transparent)]" : ""} ${m.lessons.length > max ? "border-err/60" : ""}`}
                >
                  <MilestoneHead m={m} i={i} n={layout.length} max={max} canEdit={canEdit} busy={busy} run={run} onShift={(d) => shiftMs(i, d)} savedEmpty={!roadmap.milestones.find((x) => x.id === m.id)?.lessons.length && !m.lessons.length} />
                  <ul className="mt-3 min-h-12 space-y-1.5 rounded-lg border-2 border-dashed border-transparent">
                    {m.lessons.map((l, k) => chip(l, m.id, k, m.lessons.length))}
                    {!m.lessons.length && <li className="rounded-lg border-2 border-dashed border-line py-3 text-center text-xs text-muted">Kéo bài vào đây</li>}
                  </ul>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
        {canEdit && <AddMilestone roadmapId={roadmap.id} run={run} busy={busy} />}
      </div>

      <aside {...dropProps(POOL)} className={`panel h-fit p-4 lg:sticky lg:top-20 ${over === POOL ? "ring-2 ring-brand" : ""}`}>
        <h2 className="font-semibold">Bài chưa xếp ({roadmap.level})</h2>
        <p className="mb-2 text-xs text-muted">Kéo vào chặng để thêm; kéo ra đây để bỏ khỏi lộ trình.</p>
        <div className="relative mb-2">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Lọc mã, tên bài" className={`${inputCls} pl-8`} />
        </div>
        <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto">
          {pool.map((l) => chip(l, POOL))}
          {!pool.length && <li className="py-4 text-center text-xs text-muted">Không còn bài nào chưa xếp.</li>}
        </ul>
      </aside>

      <AnimatePresence>
        {dirty && canEdit && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed inset-x-0 bottom-4 z-30 mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-2xl"
          >
            <span className={`text-sm ${overLimit ? "font-semibold text-err" : "text-muted"}`}>
              {overLimit ? `Có chặng vượt ${max} bài (BR08)` : "Bố cục đã thay đổi"}
            </span>
            <button className={`${btnGhostCls} inline-flex items-center gap-1.5`} onClick={() => setLayout(toLayout(roadmap))}>
              <RotateCcw size={15} /> Hoàn tác
            </button>
            <button className={`${btnCls} inline-flex items-center gap-1.5`} disabled={busy || overLimit} onClick={saveLayout}>
              <Save size={15} /> Lưu bố cục
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MilestoneHead({ m, i, n, max, canEdit, busy, run, onShift, savedEmpty }) {
  const [edit, setEdit] = useState(false);
  const [title, setTitle] = useState(m.title);
  const [ratio, setRatio] = useState(Math.round(m.pass_ratio * 100));
  const full = m.lessons.length;
  const save = () =>
    run(async () => {
      await api.put(`/admin/content/milestones/${m.id}`, { title, pass_ratio: ratio / 100 });
      setEdit(false);
    }, "Đã lưu chặng");
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {edit ? (
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={`${inputCls} max-w-xs`} autoFocus />
        ) : (
          <h3 className="font-semibold">{m.title}</h3>
        )}
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${full > max ? "bg-err/10 text-err" : full === max ? "bg-n3/15 text-n3" : "bg-surface-2 text-muted"}`}>
          {full}/{max} bài
        </span>
        <span className="text-xs text-muted">Qua chặng: {Math.round(m.pass_ratio * 100)}%</span>
        {canEdit && (
          <span className="ml-auto flex items-center gap-1">
            <button className="rounded p-1 hover:bg-surface-2 disabled:opacity-20" disabled={i === 0} onClick={() => onShift(-1)} aria-label="Đưa chặng lên">
              <ArrowUp size={15} />
            </button>
            <button className="rounded p-1 hover:bg-surface-2 disabled:opacity-20" disabled={i === n - 1} onClick={() => onShift(1)} aria-label="Đưa chặng xuống">
              <ArrowDown size={15} />
            </button>
            {!edit && (
              <button className="rounded px-2 py-1 text-xs hover:bg-surface-2" onClick={() => setEdit(true)}>
                Sửa
              </button>
            )}
            {savedEmpty && (
              <button className="rounded p-1 text-err hover:bg-err/10" disabled={busy} onClick={() => run(() => api.delete(`/admin/content/milestones/${m.id}`), "Đã xoá chặng")} aria-label="Xoá chặng">
                <Trash2 size={15} />
              </button>
            )}
          </span>
        )}
      </div>
      <AnimatePresence>
        {edit && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <label className="mt-3 flex items-center gap-3 text-sm">
              Ngưỡng qua chặng
              <input type="range" min={60} max={100} step={5} value={ratio} onChange={(e) => setRatio(Number(e.target.value))} className="flex-1 accent-[var(--brand)]" />
              <b className="w-10 tabular-nums">{ratio}%</b>
            </label>
            <div className="mt-2 flex gap-2">
              <button className={btnCls} disabled={busy || title.trim().length < 2} onClick={save}>Lưu chặng</button>
              <button className={btnGhostCls} onClick={() => (setEdit(false), setTitle(m.title), setRatio(Math.round(m.pass_ratio * 100)))}>Huỷ</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AddMilestone({ roadmapId, run, busy }) {
  const [title, setTitle] = useState("");
  return (
    <form
      className="mt-4 flex gap-2 pl-8"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api.post(`/admin/content/roadmaps/${roadmapId}/milestones`, { title, pass_ratio: 0.8 });
          setTitle("");
        }, "Đã thêm chặng");
      }}
    >
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tên chặng mới, ví dụ: Chặng 6 - Ôn tổng hợp" className={inputCls} />
      <button className={`${btnGhostCls} inline-flex shrink-0 items-center gap-1.5`} disabled={busy || title.trim().length < 2}>
        <Plus size={15} /> Thêm chặng
      </button>
    </form>
  );
}
