// Trang giữ chỗ cho chức năng chưa làm. Người phụ trách thay nội dung file trang của mình.
export default function TodoPage({ title, useCase, owner, wave }) {
  return (
    <section className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-muted">
        {useCase} · Phụ trách: {owner} · Đợt {wave}
      </p>
      <p className="mt-4 rounded-lg border border-line bg-white p-4 text-sm">
        Chưa làm. Đặc tả use case và sơ đồ hoạt động ở docs/Bao_cao_phan_tich_yeu_cau.docx (Chương 6 và 7).
      </p>
    </section>
  );
}
