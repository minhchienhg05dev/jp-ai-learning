// Route khu Học tập: truyện đọc theo cấp, từ điển + sổ từ, nghe chép chính tả. Ai cũng vào được;
// tiến độ đọc và sổ từ chỉ lưu khi đã đăng nhập.
import { lazyPreload } from "../../lib/lazyPreload";

const ReadersPage = lazyPreload(() => import("./ReadersPage"));
const StoryPage = lazyPreload(() => import("./StoryPage"));
const DictionaryPage = lazyPreload(() => import("./DictionaryPage"));
const DictationPage = lazyPreload(() => import("./DictationPage"));

const routes = [
  { path: "/doc", element: <ReadersPage />, access: "public", title: "Truyện đọc" },
  { path: "/doc/:id", element: <StoryPage />, access: "public", title: "Đọc truyện" },
  { path: "/tu-dien", element: <DictionaryPage />, access: "public", title: "Từ điển" },
  { path: "/nghe-chep", element: <DictationPage />, access: "public", title: "Nghe chép chính tả" },
];

export default routes;
