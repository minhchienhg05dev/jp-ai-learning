// Nút "Báo lỗi" gắn ở câu hỏi, bài học, khung giải thích AI (UC15). Phụ trách: Sơn - Đợt 1.
// Người khác chỉ việc đặt <ReportIssueButton entityType="question" entityId={q.id} /> vào trang của mình.
// TODO (Sơn): mở biểu mẫu (loại lỗi, mô tả >= 10 ký tự, ảnh jpg/png <= 5MB), gọi POST /api/feedback.
export default function ReportIssueButton({ entityType, entityId }) {
  return (
    <button
      type="button"
      className="text-sm text-muted underline hover:text-ink"
      onClick={() => alert(`Chưa làm: báo lỗi ${entityType} ${entityId}`)}
    >
      Báo lỗi
    </button>
  );
}
