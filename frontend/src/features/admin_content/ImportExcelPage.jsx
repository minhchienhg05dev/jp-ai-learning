// Nhập nhiều bài học một lúc từ file Excel (mở rộng UC23) - Phụ trách: Chiến
// Luồng: tải file mẫu hoặc xuất bài đang có -> điền trong Excel -> chọn file -> xem trước, sửa lỗi theo dòng -> nhập vào hàng chờ duyệt.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import AdminShell, { Notice, StatusBadge, btnCls, btnGhostCls, inputCls, useRoles } from "./adminUi";

const ACTION = {
  create: { label: "Thêm mới", cls: "bg-ok/10 text-ok" },
  update: { label: "Cập nhật", cls: "bg-n4/15 text-n4" },
  skip: { label: "Giữ nguyên (đã xuất bản)", cls: "bg-line text-muted" },
};

function Step({ n, title, children }) {
  return (
    <section className="min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-brand text-xs text-on-brand">{n}</span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ErrorTable({ errors }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-err/30">
      <table className="w-full text-sm">
        <thead className="bg-err/5 text-left text-err">
          <tr>
            <th className="px-3 py-2">Sheet</th>
            <th className="px-3 py-2">Dòng</th>
            <th className="px-3 py-2">Bài</th>
            <th className="px-3 py-2">Lỗi cần sửa</th>
          </tr>
        </thead>
        <tbody>
          {errors.map((e, i) => (
            <tr key={i} className="border-t border-line align-top">
              <td className="whitespace-nowrap px-3 py-1.5">{e.sheet || "—"}</td>
              <td className="px-3 py-1.5 tabular-nums">{e.row || "—"}</td>
              <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs">{e.lesson || "—"}</td>
              <td className="px-3 py-1.5">{e.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LessonTable({ lessons }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-sm">
        <thead className="bg-line/30 text-left text-muted">
          <tr>
            <th className="px-3 py-2">Mã</th>
            <th className="px-3 py-2">Tên bài</th>
            <th className="px-3 py-2">Chặng</th>
            <th className="px-3 py-2 text-right">Từ</th>
            <th className="px-3 py-2 text-right">Kanji</th>
            <th className="px-3 py-2 text-right">Ngữ pháp</th>
            <th className="px-3 py-2 text-right">Câu hỏi</th>
            <th className="px-3 py-2">Sẽ làm</th>
          </tr>
        </thead>
        <tbody>
          {lessons.map((l) => {
            const a = ACTION[l.action];
            return (
              <tr key={l.code} className="border-t border-line align-top">
                <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs">{l.code}</td>
                <td className="px-3 py-1.5">
                  {l.title}
                  {l.is_sample && <span className="ml-2 rounded bg-brand/10 px-1.5 text-xs text-brand">Học thử</span>}
                </td>
                <td className="px-3 py-1.5 text-muted">
                  {l.milestone_order ? `Chặng ${l.milestone_order}` : "—"}
                  {l.milestone_title && <span className="block text-xs">{l.milestone_title}</span>}
                  {l.order_no && <span className="block text-xs">Bài thứ {l.order_no} trong chặng</span>}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">{l.counts.vocabulary}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{l.counts.kanji}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{l.counts.grammar}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{l.counts.questions}</td>
                <td className="px-3 py-1.5">
                  {a && <span className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${a.cls}`}>{a.label}</span>}
                  {l.current_status && l.action === "update" && (
                    <span className="mt-1 block text-xs text-muted">
                      Đang: <StatusBadge status={l.current_status} />
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function ImportExcelPage() {
  const { canEdit } = useRoles();
  const inputRef = useRef(null);
  const [roadmaps, setRoadmaps] = useState(["ROADMAP_N5"]);
  const [roadmap, setRoadmap] = useState("ROADMAP_N5");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    api
      .get("/admin/content/milestones")
      .then((ms) => {
        const codes = [...new Set(ms.map((m) => m.roadmap_code).filter(Boolean))].sort().reverse();
        if (codes.length) {
          setRoadmaps(codes);
          setRoadmap((r) => (codes.includes(r) ? r : codes[0]));
        }
      })
      .catch(() => {});
  }, []);

  async function download(path, name, key) {
    setBusy(key);
    setError("");
    try {
      await api.download(path, name);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function check(f) {
    setFile(f);
    setPreview(null);
    setResult(null);
    setError("");
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".xlsx")) {
      setError("Chỉ nhận file Excel .xlsx");
      return;
    }
    setBusy("preview");
    try {
      setPreview(await api.upload("/admin/content/excel/preview", f));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function runImport() {
    setBusy("import");
    setError("");
    try {
      const res = await api.upload("/admin/content/excel/import", file);
      // Có lỗi kiểm tra thì không nạp gì: hiện lỗi như khi xem trước. Nạp xong (hoặc dừng giữa chừng) thì hiện kết quả.
      setPreview(res);
      if (res.ok || res.imported?.length) setResult(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  function reset() {
    setFile(null);
    setPreview(null);
    setResult(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  const lessons = preview?.lessons || [];
  const errors = preview?.errors || [];
  const willWrite = lessons.filter((l) => l.action !== "skip").length;
  const counts = Object.fromEntries(Object.keys(ACTION).map((k) => [k, lessons.filter((l) => l.action === k).length]));

  return (
    <AdminShell title="Nhập bài từ Excel">
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Soạn nhiều bài một lúc trong Excel rồi tải lên. Bài nhập vào sẽ ở trạng thái <b className="text-ink">Chờ duyệt</b>, một người khác duyệt và xuất bản
        thì học viên mới thấy. Bài đã xuất bản được giữ nguyên.
      </p>
      <Notice error={error} />
      <div className="grid gap-4">
        <Step n="1" title="Lấy file mẫu">
          <div className="flex flex-wrap items-end gap-3">
            <button className={btnGhostCls} disabled={!!busy} onClick={() => download("/admin/content/excel/template", "mau_nhap_bai_hoc.xlsx", "template")}>
              {busy === "template" ? "Đang tải..." : "Tải file mẫu trống"}
            </button>
            <span className="pb-2 text-sm text-muted">hoặc</span>
            <label className="text-sm">
              Xuất bài đang có của lộ trình
              <select className={`${inputCls} mt-1`} value={roadmap} onChange={(e) => setRoadmap(e.target.value)}>
                {roadmaps.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <button
              className={btnGhostCls}
              disabled={!!busy}
              onClick={() => download(`/admin/content/excel/export?roadmap=${encodeURIComponent(roadmap)}`, `bai_hoc_${roadmap}.xlsx`, "export")}
            >
              {busy === "export" ? "Đang xuất..." : "Xuất ra Excel"}
            </button>
          </div>
          <p className="mt-2 text-xs text-muted">
            File xuất ra dùng đúng khuôn của file mẫu: sửa trực tiếp rồi tải lên lại, giữ nguyên mã bài và mã câu hỏi để cập nhật đúng bài cũ. Sheet Hướng dẫn
            trong file ghi rõ quy tắc từng cột.
          </p>
        </Step>

        <Step n="2" title="Chọn file đã điền và kiểm tra">
          {!canEdit ? (
            <p className="text-sm text-muted">Chỉ tài khoản Biên tập viên hoặc Super Admin được nhập bài.</p>
          ) : (
            <>
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  check(e.dataTransfer.files?.[0] || null);
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center text-sm transition-colors duration-150 ${dragging ? "border-brand bg-brand/5" : "border-line hover:border-brand"}`}
              >
                <input ref={inputRef} type="file" accept=".xlsx" className="sr-only" onChange={(e) => check(e.target.files?.[0] || null)} />
                <span className="font-medium">{file ? file.name : "Kéo file .xlsx vào đây hoặc bấm để chọn"}</span>
                <span className="mt-1 text-xs text-muted">{busy === "preview" ? "Đang kiểm tra..." : "Tối đa 5 MB. Chưa có gì được ghi vào database ở bước này."}</span>
              </label>
              {file && !busy && (
                <div className="mt-2 flex gap-2">
                  <button className={btnGhostCls} onClick={() => check(file)}>
                    Kiểm tra lại
                  </button>
                  <button className={btnGhostCls} onClick={reset}>
                    Chọn file khác
                  </button>
                </div>
              )}
            </>
          )}
        </Step>

        {preview && (
          <Step n="3" title="Xem trước và nhập">
            {result ? (
              <div className="rounded-xl bg-ok/5 p-4 text-sm">
                <p className="font-medium text-ok">
                  Đã nhập {result.imported.length} bài vào hàng chờ duyệt
                  {result.skipped.length > 0 && `, giữ nguyên ${result.skipped.length} bài đã xuất bản`}.
                </p>
                {result.imported.length > 0 && <p className="mt-1 font-mono text-xs text-muted">{result.imported.join(", ")}</p>}
                {!result.ok && <p className="mt-2 text-err">Nhập bị dừng giữa chừng, xem lỗi bên dưới rồi tải lại file để nạp tiếp.</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to="/admin/kiem-duyet" className={btnCls}>
                    Sang trang Kiểm duyệt
                  </Link>
                  <Link to="/admin/bai-hoc?status=pending_review" className={btnGhostCls}>
                    Xem các bài chờ duyệt
                  </Link>
                  <button className={btnGhostCls} onClick={reset}>
                    Nhập file khác
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap gap-2 text-sm">
                  <span className="rounded-lg bg-line/30 px-3 py-1">{lessons.length} bài trong file</span>
                  {counts.create > 0 && <span className="rounded-lg bg-ok/10 px-3 py-1 text-ok">{counts.create} bài mới</span>}
                  {counts.update > 0 && <span className="rounded-lg bg-n4/15 px-3 py-1 text-n4">{counts.update} bài cập nhật</span>}
                  {counts.skip > 0 && <span className="rounded-lg bg-line px-3 py-1 text-muted">{counts.skip} bài đã xuất bản, giữ nguyên</span>}
                  {errors.length > 0 && <span className="rounded-lg bg-err/10 px-3 py-1 text-err">{errors.length} lỗi cần sửa</span>}
                </div>
                {errors.length > 0 && (
                  <div className="mb-4">
                    <p className="mb-2 text-sm">Sửa các dòng dưới đây trong file Excel, lưu lại rồi bấm Kiểm tra lại. Còn lỗi thì chưa nhập được bài nào.</p>
                    <ErrorTable errors={errors} />
                  </div>
                )}
                {lessons.length > 0 && <LessonTable lessons={lessons} />}
                {lessons.length === 0 && errors.length === 0 && <p className="text-sm text-muted">File chưa có bài nào ở sheet Bài.</p>}
                {canEdit && (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button className={btnCls} disabled={!preview.ok || !!busy || willWrite === 0} onClick={runImport}>
                      {busy === "import" ? "Đang nhập..." : `Nhập ${willWrite} bài vào hàng chờ duyệt`}
                    </button>
                    {preview.ok && willWrite > 0 && (
                      <span className="text-xs text-muted">Bài đã có sẽ được thay nội dung (từ vựng, Kanji, ngữ pháp, câu hỏi) theo file.</span>
                    )}
                  </div>
                )}
              </>
            )}
            {result && !result.ok && errors.length > 0 && (
              <div className="mt-3">
                <ErrorTable errors={errors} />
              </div>
            )}
          </Step>
        )}
      </div>
    </AdminShell>
  );
}
