// Ảnh chụp văn hoá, con người Nhật dùng trên trang chủ, trang tuyến và trang đăng nhập / đăng ký.
// Nguồn: Unsplash (ảnh miễn phí theo Unsplash License, dùng thương mại được, không bắt buộc ghi tên; không dùng ảnh Unsplash+).
// Ảnh tải thẳng từ images.unsplash.com, kích thước theo màn hình (srcset) nên không nằm trong repo.
// Đổi ảnh: thay `id` (phần sau "photo-" trong đường dẫn ảnh Unsplash). `pos`: điểm giữ lại khi ảnh bị cắt cho vừa khung.
const BASE = "https://images.unsplash.com/photo-";
const WIDTHS = [480, 800, 1200, 1600];

export const photoUrl = (id, w = 800) => `${BASE}${id}?auto=format&fit=crop&q=70&w=${w}`;
export const photoSrcSet = (id) => WIDTHS.map((w) => `${photoUrl(id, w)} ${w}w`).join(", ");

// Trang chủ: mỗi ảnh là một từ có trong bộ từ vựng của web
export const LIFE_PHOTOS = [
  {
    id: "1645346828273-268036c2f561",
    w: "駅",
    r: "えき",
    vi: "nhà ga",
    level: "N5",
    alt: "Hành khách đứng chờ tàu trên sân ga ở Tokyo vào buổi tối mưa",
  },
  {
    id: "1748582903432-4c61bcc5c75d",
    w: "交差点",
    r: "こうさてん",
    vi: "ngã tư",
    level: "N5",
    alt: "Dòng người băng qua một ngã tư đông đúc ở Tokyo, nhìn từ trên cao",
  },
  {
    id: "1767197455269-ed808e2b3831",
    w: "神社",
    r: "じんじゃ",
    vi: "đền Thần đạo",
    level: "N4",
    alt: "Mọi người tụ họp trước một ngôi đền Thần đạo sáng đèn vào ban đêm",
  },
  {
    id: "1493780474015-ba834fd0ce2f",
    w: "着物",
    r: "きもの",
    vi: "áo kimono",
    level: "N4",
    alt: "Hai người mặc kimono cầm ô giấy đi trên con phố lát đá ở Kyoto",
  },
];

// Mỗi tuyến JLPT một ảnh: càng lên cao càng đi xa hơn trong đời sống ở Nhật
export const LINE_PHOTOS = {
  N5: {
    id: "1766731574115-78e623815124",
    w: "コンビニ",
    vi: "Mua đồ ở cửa hàng tiện lợi",
    alt: "Một cửa hàng tiện lợi nhỏ ở Nhật với kệ bánh kẹo và đồ uống",
  },
  N4: {
    id: "1600259921943-dd76e768f0f5",
    w: "居酒屋",
    vi: "Gọi món ở quán nhậu kiểu Nhật",
    alt: "Khách ngồi quanh quầy của một quán izakaya ở Shinjuku, đầu bếp đang nấu",
  },
  N3: {
    id: "1493976040374-85c8e12f0c0e",
    w: "京都",
    vi: "Dạo phố cổ Kyoto",
    alt: "Hai người mặc kimono đứng trên con phố cổ Kyoto lúc hoàng hôn, phía xa là ngôi tháp",
  },
  N2: {
    id: "1718965106191-3738e6bca24a",
    w: "新宿",
    vi: "Đi làm giữa phố Shinjuku",
    pos: "50% 80%",
    alt: "Người đi bộ trên phố Shinjuku giữa những toà nhà cao tầng",
  },
  N1: {
    id: "1528164344705-47542687000d",
    w: "富士山",
    vi: "Ngắm núi Phú Sĩ từ chùa Chureito",
    alt: "Núi Phú Sĩ phủ tuyết nhìn từ chùa Chureito lúc chiều tà",
  },
};

// Trang đăng nhập, đăng ký và nền phần kêu gọi cuối trang chủ
export const SCENE_PHOTOS = {
  login: {
    id: "1758470475836-f782eb7b3d35",
    jp: "おかえりなさい",
    vi: "Chào mừng bạn trở lại",
    pos: "50% 30%",
    alt: "Một người đeo ba lô đi giữa hàng cổng torii đỏ ở đền Fushimi Inari, Kyoto",
  },
  register: {
    id: "1624253321171-1be53e12f5f4",
    jp: "はじめまして",
    vi: "Rất vui được gặp bạn",
    alt: "Con dốc lát đá dẫn tới ngôi tháp Yasaka ở Kyoto lúc hoàng hôn",
  },
  departure: { id: "1721075142071-93e08d3d28e1", alt: "" },
};
