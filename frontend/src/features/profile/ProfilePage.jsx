// Hồ sơ và mục tiêu học (UC06): hồ sơ, mục tiêu JLPT và ngày thi, thời lượng mỗi ngày, nhắc học,
// đổi mật khẩu, xuất dữ liệu cá nhân, rút đồng ý giọng nói, yêu cầu xóa tài khoản (chờ 30 ngày).
import { AnimatePresence, motion } from "motion/react";
import { AlarmClock, BellOff, BellRing, CalendarDays, Download, Flag, KeyRound, Mic, Send, ShieldAlert, Smartphone, Target, Trash2, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import BackBar, { Crumb } from "../../components/BackButton";
import { CountUp } from "../../components/fx";
import { LINES, lineColor } from "../../components/transit";
import { api } from "../../lib/api";
import { useApi } from "../../lib/cache";
import { disablePush, enablePush, pushState, useInstall } from "../../lib/pwa";
import { toast } from "../../lib/toast";
import PasswordChecklist, { passwordOk } from "../auth/PasswordChecklist";
import { PageState } from "../learning/LessonShell";

const TABS = [
  { id: "goal", label: "Mục tiêu học", icon: Target },
  { id: "profile", label: "Hồ sơ", icon: UserRound },
  { id: "security", label: "Bảo mật", icon: KeyRound },
  { id: "data", label: "Dữ liệu cá nhân", icon: ShieldAlert },
  { id: "tickets", label: "Phiếu báo lỗi", icon: Flag },
];
const MINUTES = [10, 15, 30, 45, 60, 90];
const LEVELS = ["N5", "N4", "N3", "N2", "N1"];

// Bật / tắt nhận thông báo nhắc học trên máy đang dùng, gửi thử; gợi ý cài ứng dụng (iPhone bắt buộc phải cài mới nhận được)
function PushControl() {
  const [state, setState] = useState("loading");
  const [busy, setBusy] = useState(false);
  const app = useInstall();
  useEffect(() => {
    pushState().then(setState);
  }, []);
  const run = async (fn, ok) => {
    setBusy(true);
    try {
      const r = await fn();
      if (typeof r === "string") setState(r);
      if (ok) toast(ok);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  const text = {
    loading: "Đang kiểm tra...",
    unsupported: app.ios ? "Trên iPhone, hãy cài Ekigo ra màn hình chính rồi mở từ đó để nhận thông báo." : "Trình duyệt này không hỗ trợ thông báo.",
    "server-off": "Máy chủ chưa bật thông báo nhắc học (quản trị cần tạo khoá VAPID).",
    denied: "Bạn đã chặn thông báo của trang này. Mở cài đặt trang web trong trình duyệt để cho phép lại.",
    off: "Máy này chưa nhận thông báo.",
    on: "Máy này đang nhận thông báo nhắc học.",
  }[state];
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 px-4 py-3 text-sm">
      {state === "on" ? <BellRing size={16} className="text-ok" /> : <BellOff size={16} className="text-muted" />}
      <span className="min-w-0 flex-1">{text}</span>
      {state === "off" && (
        <button type="button" disabled={busy} className="btn btn-primary rounded-full px-4 py-1.5 text-sm" onClick={() => run(enablePush, "Đã bật thông báo trên máy này")}>
          Bật trên máy này
        </button>
      )}
      {state === "on" && (
        <>
          <button type="button" disabled={busy} className="btn btn-ghost rounded-full px-3 py-1.5 text-sm" onClick={() => run(() => api.post("/notify/test"), "Đã gửi thông báo thử")}>
            <Send size={14} /> Gửi thử
          </button>
          <button type="button" disabled={busy} className="rounded-full px-3 py-1.5 text-sm text-muted hover:text-err" onClick={() => run(disablePush)}>
            Tắt trên máy này
          </button>
        </>
      )}
      {app.canPrompt && (
        <button type="button" className="btn btn-ghost rounded-full px-3 py-1.5 text-sm" onClick={() => app.install()}>
          <Smartphone size={14} /> Cài ứng dụng
        </button>
      )}
    </div>
  );
}

function Label({ children, hint }) {
  return (
    <div className="mb-2">
      <p className="font-semibold">{children}</p>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

function useSave(setData) {
  const [busy, setBusy] = useState(false);
  const save = async (body, message = "Đã lưu") => {
    setBusy(true);
    try {
      const p = await api.put("/profile/me", body);
      setData(p);
      toast(message);
      return p;
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return [save, busy];
}

// ------------------------------------------------------------ Mục tiêu học
function GoalTab({ p, setData }) {
  const [form, setForm] = useState({
    jlpt_goal: p.jlpt_goal,
    exam_date: p.exam_date || "",
    daily_minutes: p.daily_minutes,
    reminder_time: p.reminder_time || "",
    reminder_channel: p.reminder_channel || "",
  });
  const [save, busy] = useSave(setData);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const today = new Date().toISOString().slice(0, 10);

  async function onSave() {
    // chọn nhắc qua thông báo: bật nhận thông báo trên máy này luôn (nếu máy chủ đã bật)
    if (form.reminder_time && (form.reminder_channel || "browser") === "browser" && (await pushState()) === "off") {
      await enablePush().catch((e) => toast.error(e.message));
    }
    save({
      jlpt_goal: form.jlpt_goal || null,
      exam_date: form.exam_date || null,
      daily_minutes: form.daily_minutes,
      reminder_time: form.reminder_time || null,
      reminder_channel: form.reminder_time ? form.reminder_channel || "browser" : null,
    }, "Đã lưu mục tiêu học");
  }

  return (
    <div className="space-y-8">
      <div>
        <Label hint="Lộ trình gợi ý và Thi thử sẽ bám theo cấp độ này.">Cấp JLPT muốn đạt</Label>
        <div className="grid grid-cols-5 gap-2">
          {LEVELS.map((lv) => {
            const on = form.jlpt_goal === lv;
            return (
              <motion.button
                key={lv}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => set("jlpt_goal", on ? null : lv)}
                className="relative rounded-xl border-2 px-2 py-3 text-center transition-colors"
                style={{ borderColor: on ? lineColor(lv) : "var(--color-line)", background: on ? `color-mix(in srgb, ${lineColor(lv)} 14%, transparent)` : undefined }}
                aria-pressed={on}
              >
                <span className="block text-xl font-extrabold" style={{ color: lineColor(lv) }}>
                  {lv}
                </span>
                <span className="block text-xs text-muted">{LINES[lv].sub}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <Label hint="Để trống nếu chưa đăng ký thi.">
            <CalendarDays size={16} className="mr-1 inline" /> Ngày thi dự kiến
          </Label>
          <input type="date" min={today} value={form.exam_date} onChange={(e) => set("exam_date", e.target.value)} className="field w-full" />
          {p.days_to_exam != null && form.exam_date === p.exam_date && (
            <p className="mt-2 text-sm">
              Còn <b className="text-brand"><CountUp value={p.days_to_exam} /></b> ngày nữa là thi.
            </p>
          )}
        </div>
        <div>
          <Label hint="Ôn tập hôm nay sẽ chia bài vừa thời lượng này.">Thời gian học mỗi ngày</Label>
          <div className="flex flex-wrap gap-2">
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => set("daily_minutes", m)}
                className={`relative rounded-full border px-3.5 py-1.5 text-sm ${form.daily_minutes === m ? "border-brand font-semibold text-brand" : "border-line"}`}
              >
                {form.daily_minutes === m && <motion.span layoutId="minutes-pill" className="absolute inset-0 rounded-full bg-brand-soft" />}
                <span className="relative">{m} phút</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <Label hint="Mỗi ngày gửi một thông báo vào giờ bạn chọn, kèm số mục cần ôn. Hôm nay học xong rồi thì không làm phiền.">
          <AlarmClock size={16} className="mr-1 inline" /> Nhắc học
        </Label>
        <div className="flex flex-wrap items-center gap-3">
          <input type="time" value={form.reminder_time} onChange={(e) => set("reminder_time", e.target.value)} className="field w-36" />
          <select value={form.reminder_channel || "browser"} onChange={(e) => set("reminder_channel", e.target.value)} className="field w-56" disabled={!form.reminder_time}>
            <option value="browser">Thông báo trên máy</option>
            <option value="email" disabled>
              Email (sắp có)
            </option>
          </select>
          {form.reminder_time && (
            <button type="button" className="text-sm text-muted hover:text-err" onClick={() => set("reminder_time", "")}>
              Tắt nhắc học
            </button>
          )}
        </div>
        {form.reminder_time && (form.reminder_channel || "browser") === "browser" && <PushControl />}
      </div>

      <button className="btn btn-primary" disabled={busy} onClick={onSave}>
        {busy ? "Đang lưu..." : "Lưu mục tiêu"}
      </button>
    </div>
  );
}

// ------------------------------------------------------------ Hồ sơ
function ProfileTab({ p, setData }) {
  const { reload } = useAuth();
  const [name, setName] = useState(p.display_name || "");
  const [save, busy] = useSave(setData);
  const initials = (p.display_name || p.email || "?").trim().split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase();
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        {p.avatar_url ? (
          <img src={p.avatar_url} alt="" className="h-20 w-20 rounded-2xl object-cover" referrerPolicy="no-referrer" />
        ) : (
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-brand text-2xl font-extrabold text-on-brand">{initials}</span>
        )}
        <div>
          <p className="text-xl font-bold">{p.display_name}</p>
          <p className="text-sm text-muted">{p.email}</p>
          <p className="text-xs text-muted">Tham gia từ {p.created_at ? new Date(p.created_at).toLocaleDateString("vi-VN") : "--"}</p>
        </div>
      </div>
      <div className="max-w-sm">
        <Label>Tên hiển thị</Label>
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="field w-full" />
      </div>
      <button
        className="btn btn-primary"
        disabled={busy || !name.trim() || name.trim() === p.display_name}
        onClick={async () => {
          if (await save({ display_name: name.trim() }, "Đã đổi tên hiển thị")) reload();
        }}
      >
        Lưu
      </button>
    </div>
  );
}

// ------------------------------------------------------------ Bảo mật
function SecurityTab({ p }) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  async function onSubmit(e) {
    e.preventDefault();
    if (!passwordOk(form.next, p.email || "")) return toast.error("Mật khẩu mới chưa đạt yêu cầu");
    if (form.next !== form.confirm) return toast.error("Mật khẩu nhập lại không khớp");
    setBusy(true);
    try {
      await api.post("/profile/password", { current_password: form.current, new_password: form.next });
      toast("Đã đổi mật khẩu");
      setForm({ current: "", next: "", confirm: "" });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={onSubmit} className="max-w-sm space-y-4">
      <div>
        <Label>Mật khẩu hiện tại</Label>
        <input type="password" autoComplete="current-password" value={form.current} onChange={set("current")} className="field w-full" />
      </div>
      <div>
        <Label>Mật khẩu mới</Label>
        <input type="password" autoComplete="new-password" value={form.next} onChange={set("next")} className="field mb-3 w-full" />
        <PasswordChecklist password={form.next} email={p.email || ""} />
      </div>
      <div>
        <Label>Nhập lại mật khẩu mới</Label>
        <input type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} className="field w-full" />
      </div>
      <button className="btn btn-primary" disabled={busy || !form.current}>
        {busy ? "Đang đổi..." : "Đổi mật khẩu"}
      </button>
    </form>
  );
}

// ------------------------------------------------------------ Dữ liệu cá nhân
function DataTab({ p, setData }) {
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(false);
  const run = (key, fn) => async () => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="space-y-6">
      <div className="panel p-5">
        <p className="flex items-center gap-2 font-semibold">
          <Download size={18} /> Xuất dữ liệu
        </p>
        <p className="mt-1 text-sm text-muted">Hồ sơ, tiến độ bài học, bài kiểm tra, sổ tay lỗi sai, lịch ôn tập, phiếu báo lỗi.</p>
        <div className="mt-3 flex gap-2">
          <button className="btn btn-ghost" disabled={!!busy} onClick={run("json", () => api.download("/profile/export?format=json", "ekigo-du-lieu-ca-nhan.json"))}>
            {busy === "json" ? "Đang tạo..." : "Tải JSON"}
          </button>
          <button className="btn btn-ghost" disabled={!!busy} onClick={run("csv", () => api.download("/profile/export?format=csv", "ekigo-du-lieu-ca-nhan.zip"))}>
            {busy === "csv" ? "Đang tạo..." : "Tải CSV (zip)"}
          </button>
        </div>
      </div>

      <div className="panel flex items-start justify-between gap-4 p-5">
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <Mic size={18} /> Lưu bản ghi giọng nói
          </p>
          <p className="mt-1 text-sm text-muted">Cho phép lưu bản ghi khi luyện phát âm và AI Kaiwa để xem lại tiến bộ. Tắt thì bản ghi chỉ dùng để chấm rồi bỏ.</p>
        </div>
        <button
          role="switch"
          aria-checked={p.voice_consent}
          onClick={run("voice", async () => {
            setData(await api.put("/profile/me", { voice_consent: !p.voice_consent }));
            toast(p.voice_consent ? "Đã rút lại đồng ý lưu giọng nói" : "Đã bật lưu giọng nói");
          })}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${p.voice_consent ? "bg-ok" : "bg-line"}`}
        >
          <motion.span layout className="absolute top-1 h-5 w-5 rounded-full bg-white shadow" style={{ left: p.voice_consent ? "1.5rem" : "0.25rem" }} />
        </button>
      </div>

      <div className="rounded-2xl border border-err/40 bg-err/5 p-5">
        <p className="flex items-center gap-2 font-semibold text-err">
          <Trash2 size={18} /> Xóa tài khoản
        </p>
        {p.delete_on ? (
          <>
            <p className="mt-1 text-sm">
              Tài khoản sẽ bị xóa vĩnh viễn vào ngày <b>{new Date(p.delete_on).toLocaleDateString("vi-VN")}</b>. Trước ngày đó bạn có thể hủy.
            </p>
            <button className="btn btn-ghost mt-3" disabled={!!busy} onClick={run("cancel", async () => { setData(await api.delete("/profile/delete-request")); toast("Đã hủy yêu cầu xóa tài khoản"); })}>
              Hủy yêu cầu xóa
            </button>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">Sau 30 ngày, tài khoản và toàn bộ dữ liệu học tập sẽ bị xóa vĩnh viễn. Trong 30 ngày đó bạn có thể hủy.</p>
            <AnimatePresence mode="wait">
              {confirm ? (
                <motion.div key="c" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">Chắc chắn yêu cầu xóa?</span>
                  <button className="btn bg-err px-4 py-2 text-white" disabled={!!busy} onClick={run("del", async () => { setData(await api.post("/profile/delete-request")); setConfirm(false); toast.info("Đã ghi nhận yêu cầu xóa, chờ 30 ngày"); })}>
                    Xác nhận
                  </button>
                  <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
                    Thôi
                  </button>
                </motion.div>
              ) : (
                <motion.button key="b" className="btn btn-ghost mt-3 text-err" onClick={() => setConfirm(true)}>
                  Yêu cầu xóa tài khoản
                </motion.button>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ Phiếu báo lỗi của tôi
const TICKET_STATUS = { new: ["Đã nhận", "bg-surface-2"], in_progress: ["Đang xử lý", "bg-n3/15 text-n3"], fixed: ["Đã sửa", "bg-ok/15 text-ok"], not_an_issue: ["Không phải lỗi", "bg-surface-2 text-muted"] };

function TicketsTab() {
  const { data, loading } = useApi("/feedback/mine");
  if (loading) return <div className="skeleton h-24" />;
  if (!data?.length)
    return <p className="text-muted">Bạn chưa gửi phiếu nào. Thấy nội dung sai, bấm “Báo lỗi” ngay dưới câu hỏi hoặc bài học.</p>;
  return (
    <ul className="space-y-3">
      {data.map((t) => {
        const [label, cls] = TICKET_STATUS[t.status] || TICKET_STATUS.new;
        return (
          <li key={t.id} className="rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`rounded-md px-1.5 py-0.5 font-semibold ${cls}`}>{label}</span>
              <span className="text-muted">{t.issue_name} · {new Date(t.created_at).toLocaleDateString("vi-VN")}</span>
            </div>
            <p className="mt-2 text-sm">{t.description}</p>
            {t.response && <p className="mt-2 rounded-lg bg-brand-soft p-3 text-sm"><b>Phản hồi:</b> {t.response}</p>}
          </li>
        );
      })}
    </ul>
  );
}

export default function ProfilePage() {
  const { data: p, error, loading, setData } = useApi("/profile/me");
  const [tab, setTab] = useState(() => (window.location.hash.slice(1) in { goal: 1, profile: 1, security: 1, data: 1, tickets: 1 } ? window.location.hash.slice(1) : "goal"));
  useEffect(() => {
    window.history.replaceState(null, "", `#${tab}`);
  }, [tab]);
  if (loading || error) return <PageState loading={loading} error={error} />;

  const Body = { goal: GoalTab, profile: ProfileTab, security: SecurityTab, data: DataTab, tickets: TicketsTab }[tab];
  return (
    <section className="mx-auto max-w-4xl px-4 py-8">
      <BackBar className="mb-5">
        <Crumb last>Hồ sơ</Crumb>
      </BackBar>
      {p.delete_on && (
        <div className="mb-4 rounded-xl border border-err/40 bg-err/10 px-4 py-3 text-sm">
          Tài khoản đang chờ xóa vào {new Date(p.delete_on).toLocaleDateString("vi-VN")}.{" "}
          <button className="font-semibold underline" onClick={() => setTab("data")}>Xem hoặc hủy</button>
        </div>
      )}
      <h1 className="text-3xl font-extrabold tracking-tight">Hồ sơ và mục tiêu học</h1>
      <p className="mt-1 text-muted">Đặt mục tiêu để lộ trình, ôn tập và thi thử bám đúng nhịp của bạn.</p>

      <div className="mt-6 grid gap-6 md:grid-cols-[13rem_1fr]">
        <nav className="flex gap-1 overflow-x-auto md:flex-col" aria-label="Mục hồ sơ">
          {TABS.map((t) => {
            const Icon = t.icon;
            const on = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`relative flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${on ? "font-semibold text-brand" : "text-ink/75 hover:text-ink"}`}
              >
                {on && <motion.span layoutId="profile-tab" className="absolute inset-0 rounded-lg bg-brand-soft" transition={{ type: "spring", bounce: 0, duration: 0.35 }} />}
                <Icon size={17} className="relative" />
                <span className="relative">{t.label}</span>
              </button>
            );
          })}
        </nav>
        <AnimatePresence mode="wait">
          <motion.div key={tab} className="panel p-5 sm:p-6" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
            <Body p={p} setData={setData} />
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
