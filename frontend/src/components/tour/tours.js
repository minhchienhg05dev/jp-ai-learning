// Nội dung các tour hướng dẫn. Mỗi bước trỏ vào phần tử có data-tour="<target>"; bước không có target hiện ở giữa màn hình.
// Bước nào không tìm thấy phần tử trên trang (ví dụ chỉ có khi đã đăng nhập) sẽ được bỏ qua.

export const SITE_TOUR = "chao-mung";

export const TOURS = {
  [SITE_TOUR]: {
    name: "Giới thiệu Ekigo",
    steps: ({ isLoggedIn }) => [
      {
        title: "Chào mừng đến Ekigo 駅語",
        body: "Học tiếng Nhật như đi tàu: mỗi cấp JLPT là một tuyến, mỗi bài học là một ga. Mình dẫn bạn đi một vòng, chừng một phút.",
        start: true,
      },
      isLoggedIn
        ? { target: "nav-lo-trinh", title: "Lộ trình của bạn", body: "Ga tiếp theo cần học, kế hoạch học mỗi ngày và sơ đồ cả tuyến. Học đủ phần, làm bài kiểm tra đạt 80% thì ga sau mở." }
        : { target: "nav-lo-trinh", title: "Các tuyến JLPT", body: "Xem 5 tuyến N5 đến N1 và nội dung từng bài trước khi đăng ký." },
      { target: "nav-on-tap", title: "Ôn tập hôm nay", body: "Từ và câu đến hạn ôn theo độ nhớ của bạn, xen cả câu từng làm sai. Số trên menu là số mục cần ôn." },
      { target: "nav-luyen-tap", title: "Luyện tập", body: "Kana, Kanji, từ vựng theo trò chơi ngắn, cùng truyện đọc, từ điển và nghe chép chính tả. Không cần đăng nhập vẫn dùng được." },
      isLoggedIn
        ? { target: "nav-thi-thu", title: "Thi thử JLPT", body: "Đề có tính giờ như thi thật, tự lưu bài, lỡ tải lại trang cũng không mất." }
        : { target: "nav-test-thu", title: "Test năng lực miễn phí", body: "Khoảng 10 phút để biết bạn nên bắt đầu từ N5 hay cao hơn." },
      { target: "nav-tien-do", title: "Tiến độ", body: "Lịch những ngày đã học, chữ đã thuộc theo từng cấp và các thành tích." },
      { target: "nav-them", title: "Thêm công cụ", body: "AI Kaiwa (hội thoại), luyện phát âm, Kanji viết tay, ngữ pháp AI, truyện đọc, từ điển và nhiều thứ khác nằm ở đây." },
      { target: "giao-dien", title: "Giao diện", body: "9 kiểu màu (có chế độ tối), 4 font chữ Nhật, bật tắt âm thanh và giảm hiệu ứng chuyển động." },
      isLoggedIn
        ? { target: "tai-khoan", title: "Hồ sơ", body: "Đặt mục tiêu JLPT, số phút học mỗi ngày và ngày thi để kế hoạch học tính đúng cho bạn." }
        : { target: "tai-khoan", title: "Tạo tài khoản", body: "Đăng ký để lưu tiến độ, có lộ trình riêng, ôn tập theo độ nhớ và dùng các tính năng AI." },
      { target: "huong-dan", title: "Xem lại bất cứ lúc nào", body: "Bấm nút này để xem hướng dẫn của trang đang mở. Lộ trình, Luyện tập, Truyện đọc, Từ điển... đều có hướng dẫn riêng." },
    ],
  },

  "lo-trinh": {
    name: "Lộ trình của tôi",
    match: (p) => p === "/hoc",
    steps: () => [
      { target: "hoc-hanh-trinh", title: "Hành trình JLPT", body: "Đoàn tàu chạy dần từ N5 tới N1 theo tiến độ của bạn." },
      { target: "hoc-so-lieu", title: "Số liệu tuyến", body: "Số ga đã qua, số phần đã học và điểm kiểm tra trung bình của tuyến hiện tại." },
      { target: "hoc-ga-tiep", title: "Ga tiếp theo", body: "Bấm “Học tiếp” để vào đúng phần còn dở: từ vựng, Kanji, ngữ pháp rồi bài kiểm tra." },
      { target: "hoc-ke-hoach", title: "Kế hoạch học", body: "Chia số phút mỗi ngày cho ôn tập và bài mới, cho biết có kịp ngày thi không. Kế hoạch tự điều chỉnh mỗi tuần." },
      { target: "hoc-so-do", title: "Sơ đồ tuyến", body: "Tất cả các ga chia theo chặng. Ga đã qua có màu tuyến, ga chưa mở màu xám." },
    ],
  },

  "luyen-tap": {
    name: "Luyện tập",
    match: (p) => p === "/luyen-tap",
    steps: () => [
      { target: "lt-phong", title: "Ba phòng luyện", body: "Kana, Kanji và từ vựng. Chọn nhóm chữ, chọn kiểu luyện (chọn đáp án, gõ, nghe), mỗi lượt vài phút." },
      { target: "lt-hoc-tap", title: "Học tập", body: "Truyện đọc theo cấp, từ điển kèm sổ từ, nghe chép chính tả và duyệt Kanji theo bộ thủ." },
    ],
  },

  "truyen-doc": {
    name: "Đọc truyện",
    match: (p) => /^\/doc\/[^/]+$/.test(p),
    steps: () => [
      { target: "doc-cau", title: "Chạm để tra từ", body: "Chạm vào một từ để xem cách đọc, nghĩa, âm Hán Việt và lưu vào sổ từ. Nút loa bên trái đọc riêng câu đó." },
      { target: "doc-nghe", title: "Nghe cả bài", body: "Máy đọc lần lượt từng câu, câu đang đọc được tô sáng. Bật “Chậm” nếu nghe chưa kịp." },
      { target: "doc-furigana", title: "Furigana", body: "Tắt cách đọc trên đầu chữ Kanji khi bạn muốn tự đọc." },
      { target: "doc-dich", title: "Bản dịch", body: "Hiện nghĩa tiếng Việt của mọi câu. Hoặc bấm “Xem nghĩa” dưới từng câu." },
      { target: "doc-quiz", title: "Câu hỏi đọc hiểu", body: "Trả lời sau khi đọc xong. Điểm cao nhất được lưu khi bạn đăng nhập." },
    ],
  },

  "tu-dien": {
    name: "Từ điển",
    match: (p) => p === "/tu-dien",
    steps: () => [
      { target: "td-tim", title: "Gõ gì cũng tra được", body: "Chữ Nhật, romaji (taberu), nghĩa tiếng Việt có hoặc không dấu (an, ăn), hoặc âm Hán Việt (học hiệu)." },
      { target: "td-cap", title: "Lọc theo cấp", body: "Chỉ hiện từ N5, N4 hoặc N3." },
      { target: "td-so-tu", title: "Sổ từ của bạn", body: "Từ đã lưu khi tra hoặc khi đọc truyện nằm ở đây, ôn lại bằng thẻ lật." },
    ],
  },

  "nghe-chep": {
    name: "Nghe chép",
    match: (p) => p === "/nghe-chep",
    steps: () => [
      { target: "nc-nghe", title: "Nghe câu", body: "Nghe bao nhiêu lần cũng được, có tốc độ chậm." },
      { target: "nc-o", title: "Gõ lại câu", body: "Gõ romaji (watashi wa...) sẽ tự đổi sang hiragana. Gõ Kanji bằng bộ gõ tiếng Nhật cũng được chấm." },
      { target: "nc-ime", title: "Bộ chuyển romaji", body: "Tắt đi nếu bạn dùng bộ gõ tiếng Nhật của máy." },
      { target: "nc-cap", title: "Chọn cấp", body: "Câu lấy từ truyện đọc N5 hoặc N4, mỗi lượt 10 câu, chấm theo từng âm tiết." },
    ],
  },

  kanji: {
    name: "Kanji",
    match: (p) => p === "/ai/kanji",
    steps: () => [
      { target: "kj-che-do", title: "Ba cách học", body: "Học từng chữ, duyệt chữ theo bộ thủ, hoặc tra chữ bằng cách vẽ hay chụp ảnh." },
      { target: "kj-danh-sach", title: "Chọn chữ", body: "Lọc theo cấp hoặc tìm theo Hán Việt, nghĩa." },
      { target: "kj-the", title: "Thứ tự nét, tập viết, gợi nhớ", body: "Xem hoạt ảnh từng nét, tự viết để được chấm từng nét, và đặt câu chuyện gợi nhớ từ các bộ." },
    ],
  },
};

/** Tour riêng của trang đang mở (nếu có). */
export function pageTourId(pathname) {
  return Object.keys(TOURS).find((id) => TOURS[id].match?.(pathname)) || null;
}

/** Trang nào sẽ hiện tour giới thiệu chung ở lần đầu vào web. */
export const SITE_TOUR_PAGES = ["/", "/hoc", "/luyen-tap"];
