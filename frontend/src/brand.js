// Bộ nhận diện thương hiệu. Đổi tên sản phẩm chỉ cần sửa ở đây (và <title> trong index.html).
export const BRAND = {
  name: "Ekigo",
  jp: "駅語",
  reading: "エキゴ",
  tagline: "Mỗi ga một bước tiếng Nhật",
  descriptor: "Tự học tiếng Nhật cùng AI",
  story:
    "駅 (eki) là nhà ga, 語 (go) là ngôn ngữ. Ekigo coi việc học tiếng Nhật như một chuyến tàu: mỗi cấp JLPT là một tuyến, mỗi bài là một ga, qua ga nào thì được đóng dấu ga đó.",
};

// Bảng màu cố định của thương hiệu (dùng cho logo tĩnh, favicon, ảnh chia sẻ).
// Giao diện trong trang vẫn dùng token theo theme (bg-brand, text-n5...).
export const BRAND_COLORS = [
  { name: "Xanh đêm", hex: "#0D1424", use: "Nền chính, chữ trên nền sáng" },
  { name: "Vàng tín hiệu", hex: "#FFB547", use: "Màu nhấn, nút chính, đường ray trong logo" },
  { name: "Đỏ con dấu", hex: "#FF5C4D", use: "Dấu 済, chấm “bạn đang ở đây”, cảnh báo" },
  { name: "Trắng sân ga", hex: "#F4F1EA", use: "Nền sáng, chữ trên nền tối" },
];

export const LINE_COLORS = [
  { level: "N5", name: "Tuyến N5", hex: "#1FBF72" },
  { level: "N4", name: "Tuyến N4", hex: "#36A4EA" },
  { level: "N3", name: "Tuyến N3", hex: "#F39436" },
  { level: "N2", name: "Tuyến N2", hex: "#A387EC" },
  { level: "N1", name: "Tuyến N1", hex: "#F2495D" },
];
