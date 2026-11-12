// Ngăn tuỳ chọn giao diện: theme, font chữ Nhật, âm thanh, hiệu ứng. Mở từ nút trên thanh đầu trang.
import { AnimatePresence, motion } from "motion/react";
import { Check, CircleHelp, Download, RotateCcw, Share, Smartphone, Volume2, VolumeX, X } from "lucide-react";
import { useEffect } from "react";
import { JP_FONTS, THEMES, loadJpFont, setPrefs, usePrefs } from "../lib/prefs";
import { sound } from "../lib/sound";
import { toast } from "../lib/toast";
import { useInstall } from "../lib/pwa";
import { resetTours, startTour } from "../lib/tour";
import { SITE_TOUR } from "./tour/tours";

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <span className="relative inline-flex h-7 w-12 shrink-0 items-center">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="absolute inset-0 rounded-full bg-line transition-colors peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-brand" />
        <span className="relative ml-1 h-5 w-5 rounded-full bg-surface shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export default function SettingsPanel({ open, onClose }) {
  const prefs = usePrefs();

  useEffect(() => {
    if (!open) return;
    JP_FONTS.forEach((f) => loadJpFont(f.id));
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Tuỳ chỉnh giao diện">
          <motion.button
            aria-label="Đóng"
            className="absolute inset-0 bg-black/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="material-thick absolute top-0 right-0 flex h-full w-full max-w-md flex-col overflow-y-auto"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
          >
            <div className="material sticky top-0 z-10 flex items-center justify-between border-b border-[var(--hairline)] px-5 py-4">
              <h2 className="text-lg font-bold">Giao diện</h2>
              <button onClick={onClose} className="rounded-lg p-2 hover:bg-surface-2" aria-label="Đóng">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-8 px-5 py-6">
              <section>
                <h3 className="font-semibold">Màu sắc</h3>
                <p className="text-sm text-muted">Mỗi theme là một ga ở Nhật.</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {THEMES.map((t) => {
                    const active = prefs.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setPrefs({ theme: t.id })}
                        className={`group relative overflow-hidden rounded-xl border-2 bg-surface text-left transition-transform duration-150 active:scale-[0.97] ${
                          active ? "border-brand" : "border-[var(--hairline)] [@media(hover:hover)]:hover:border-[var(--hairline-strong)]"
                        }`}
                        aria-pressed={active}
                      >
                        <span className="block h-16 p-2" style={{ background: t.dark === null ? `linear-gradient(135deg, ${t.swatch[0]} 50%, ${t.swatch[2]} 50%)` : t.swatch[0] }}>
                          <span className="block h-2 w-10 rounded-full" style={{ background: t.swatch[1] }} />
                          <span className="mt-2 flex gap-1.5">
                            <span className="h-4 w-4 rounded-full" style={{ background: t.swatch[2] }} />
                            <span className="h-4 w-4 rounded-full" style={{ background: t.swatch[3] }} />
                          </span>
                        </span>
                        <span className="flex items-center justify-between gap-2 px-2.5 py-2 text-sm font-medium">
                          <span className="min-w-0">
                            <span className="block truncate">{t.name}</span>
                            {t.note && <span className="block truncate text-xs font-normal text-muted">{t.note}</span>}
                          </span>
                          {active && <Check size={16} className="shrink-0 text-brand" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 className="font-semibold">Font chữ Nhật</h3>
                <div className="mt-3 divide-y divide-line rounded-xl border border-line">
                  {JP_FONTS.map((f) => {
                    const active = prefs.jpFont === f.id;
                    return (
                      <button
                        key={f.id}
                        onClick={() => setPrefs({ jpFont: f.id })}
                        className={`flex w-full items-center gap-4 px-4 py-3 text-left ${active ? "bg-brand-soft" : "hover:bg-surface-2"}`}
                        aria-pressed={active}
                      >
                        {/* data-jpfont đặt biến --jp-font riêng cho ô xem trước */}
                        <span lang="ja" className="w-24 shrink-0 text-2xl" data-jpfont={f.id} style={{ fontFamily: "var(--jp-font)" }}>
                          あア漢
                        </span>
                        <span className="flex-1">
                          <span className="block font-medium">{f.name}</span>
                          <span className="block text-sm text-muted">{f.note}</span>
                        </span>
                        {active && <Check size={18} className="text-brand" />}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="divide-y divide-line">
                <Toggle
                  checked={prefs.sound}
                  onChange={(v) => {
                    setPrefs({ sound: v });
                    if (v) sound.correct();
                  }}
                  label={
                    <span className="inline-flex items-center gap-2">
                      {prefs.sound ? <Volume2 size={18} /> : <VolumeX size={18} />} Âm thanh khi trả lời
                    </span>
                  }
                  hint="Chuông khi đúng, tiếng trầm khi sai"
                />
                <Toggle
                  checked={prefs.motion === "reduce"}
                  onChange={(v) => setPrefs({ motion: v ? "reduce" : "auto" })}
                  label="Giảm hiệu ứng chuyển động"
                  hint="Tắt pháo giấy, lật thẻ và chữ chạy"
                />
              </section>

              <InstallSection />

              <section>
                <h3 className="font-semibold">Hướng dẫn sử dụng</h3>
                <div className="mt-3 grid gap-2">
                  <button
                    className="flex items-center gap-3 rounded-xl px-4 py-3 text-left shadow-[0_0_0_1px_var(--hairline-strong)] transition-colors hover:bg-surface-2"
                    onClick={() => {
                      onClose();
                      setTimeout(() => startTour(SITE_TOUR), 420);
                    }}
                  >
                    <CircleHelp size={18} className="text-brand" />
                    <span>
                      <span className="block font-medium">Xem lại phần giới thiệu</span>
                      <span className="block text-sm text-muted">Đi một vòng qua menu và các khu chính</span>
                    </span>
                  </button>
                  <button
                    className="flex items-center gap-3 rounded-xl px-4 py-3 text-left shadow-[0_0_0_1px_var(--hairline-strong)] transition-colors hover:bg-surface-2"
                    onClick={() => {
                      resetTours();
                      toast("Hướng dẫn sẽ tự hiện lại khi bạn mở từng trang");
                    }}
                  >
                    <RotateCcw size={18} className="text-brand" />
                    <span>
                      <span className="block font-medium">Hiện lại hướng dẫn ở mọi trang</span>
                      <span className="block text-sm text-muted">Mỗi trang lớn sẽ hướng dẫn lại ở lần mở tới</span>
                    </span>
                  </button>
                </div>
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

// Cài Ekigo như ứng dụng: mở từ màn hình chính, toàn màn hình, nhận thông báo nhắc học (iPhone bắt buộc phải cài)
function InstallSection() {
  const app = useInstall();
  return (
    <section>
      <h3 className="font-semibold">Ứng dụng trên máy</h3>
      <div className="mt-3 flex items-start gap-3 rounded-xl px-4 py-3 shadow-[0_0_0_1px_var(--hairline-strong)]">
        <Smartphone size={18} className="mt-0.5 shrink-0 text-brand" />
        <div className="min-w-0 flex-1 text-sm">
          {app.installed ? (
            <p>Bạn đang dùng Ekigo dạng ứng dụng.</p>
          ) : app.ios ? (
            <p>
              Trên iPhone, iPad: bấm nút Chia sẻ <Share size={14} className="inline align-[-2px]" /> của Safari rồi chọn <b>Thêm vào Màn hình chính</b>. Cài xong mới nhận được thông báo nhắc học.
            </p>
          ) : app.canPrompt ? (
            <>
              <p>Cài Ekigo ra màn hình chính để mở nhanh như một ứng dụng, dùng được cả khi mạng yếu.</p>
              <button className="btn btn-primary mt-2 rounded-full px-4 py-1.5 text-sm" onClick={() => app.install()}>
                <Download size={15} /> Cài ứng dụng
              </button>
            </>
          ) : (
            <p className="text-muted">Mở Ekigo bằng Chrome, Edge (máy tính, Android) hoặc Safari (iPhone) để cài ra màn hình chính.</p>
          )}
        </div>
      </div>
    </section>
  );
}
