// Mã thiết bị ngẫu nhiên lưu trên trình duyệt (giới hạn lượt test của khách). Không chứa thông tin cá nhân.
export function deviceId() {
  try {
    let id = localStorage.getItem("ekigo_device");
    if (!id) {
      id = (crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/-/g, "");
      localStorage.setItem("ekigo_device", id);
    }
    return id;
  } catch {
    return "khong-luu-duoc-" + Math.random().toString(36).slice(2, 10);
  }
}
