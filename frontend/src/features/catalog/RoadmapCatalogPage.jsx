// Các tuyến JLPT (UC01) - Phụ trách: Long - Đợt 1
// Trang công khai: khách chưa đăng nhập cũng xem được.
import { useEffect, useState } from "react";
import { RouteMap } from "../../components/HomePage";
import { api } from "../../lib/api";

export default function RoadmapCatalogPage() {
  const [roadmaps, setRoadmaps] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/catalog/roadmaps").then(setRoadmaps).catch((e) => setError(e.message));
  }, []);

  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold">Các tuyến JLPT</h1>
      <p className="mt-2 max-w-prose text-muted">
        Mỗi cấp độ là một tuyến, mỗi chấm là một bài. Chọn tuyến để xem các ga và học thử bài mẫu, không cần tài khoản.
      </p>
      {error && <p className="mt-4 text-err">{error}</p>}
      <div className="mt-6">{roadmaps ? <RouteMap roadmaps={roadmaps} /> : !error && <p className="text-muted">Đang tải...</p>}</div>
    </section>
  );
}
