// Test đầu vào thích ứng và đề xuất ga bắt đầu (UC16). Chỉ áp dụng khi học viên đồng ý (FR-24).
import BackBar, { Crumb } from "../../components/BackButton";
import AdaptiveTest from "../guest_test/AdaptiveTest";

export default function PlacementPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-8">
      <BackBar to="/hoc" className="mb-5">
        <Crumb last>Test đầu vào</Crumb>
      </BackBar>
      <h1 className="text-3xl font-extrabold tracking-tight">Test đầu vào</h1>
      <p className="mb-6 mt-1 text-muted">Đã biết tiếng Nhật? Làm bài này để bỏ qua các ga bạn đã vững và học đúng chỗ còn thiếu.</p>
      <AdaptiveTest kind="placement" />
    </section>
  );
}
