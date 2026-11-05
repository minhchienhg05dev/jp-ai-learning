// Trang giữ chỗ cho chức năng đang phát triển. Thay nội dung bằng trang thật khi làm xong use case.
import { Link } from "react-router-dom";

export default function TodoPage({ title, useCase, wave }) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <p className="font-jp text-6xl text-muted" lang="ja" aria-hidden="true">
        工事中
      </p>
      <h1 className="mt-4 text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-muted">
        Ga này đang được xây dựng ({useCase}, đợt {wave}). Trong lúc chờ, bạn có thể luyện Kana, Kanji và từ vựng.
      </p>
      <Link to="/luyen-tap" className="btn btn-primary mt-6">
        Đi tới Luyện tập
      </Link>
    </section>
  );
}
