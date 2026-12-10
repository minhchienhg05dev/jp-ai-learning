// Thanh báo "máy chủ đang khởi động" cho bản deploy miễn phí (xem lib/serverStatus.js)
import { Loader2 } from "lucide-react";
import { useServerWaking } from "../lib/serverStatus";

export default function ServerWaking() {
  const waking = useServerWaking();
  if (!waking) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-3">
      <div className="flex max-w-xl items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm shadow-lg">
        <Loader2 size={18} className="shrink-0 animate-spin text-brand" aria-hidden />
        <span>Máy chủ đang khởi động sau thời gian nghỉ, lần đầu có thể mất khoảng 1 phút. Trang sẽ tự tải khi sẵn sàng.</span>
      </div>
    </div>
  );
}
