// Nguồn dữ liệu và giấy phép của dữ liệu Kanji, từ vựng dùng trong khu luyện tập.
import BackBar, { Crumb } from "../../components/BackButton";

export default function CreditsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <BackBar className="mb-5">
        <Crumb last>Nguồn dữ liệu</Crumb>
      </BackBar>
      <h1 className="text-4xl font-extrabold tracking-tight">Nguồn dữ liệu</h1>
      <p className="mt-3 text-lg text-ink/80">
        Bài học trong lộ trình do nhóm biên soạn và kiểm duyệt. Khu luyện tập Kanji và từ vựng dùng các danh sách công khai dưới đây,
        nghĩa tiếng Việt và âm Hán Việt do nhóm dịch và bổ sung.
      </p>

      <ul className="panel mt-8 divide-y divide-line">
        <li className="p-5">
          <h2 className="font-semibold">KANJIDIC2 và JMdict</h2>
          <p className="mt-1 text-muted">
            Cách đọc On, Kun và nghĩa gốc tiếng Anh của Kanji; mã từ JMdict của từ vựng. Thuộc Electronic Dictionary Research and
            Development Group (EDRDG), dùng theo giấy phép Creative Commons Attribution-ShareAlike 4.0.
          </p>
          <a className="mt-2 inline-block text-brand underline" href="https://www.edrdg.org/edrdg/licence.html" target="_blank" rel="noreferrer">
            Giấy phép EDRDG
          </a>
        </li>
        <li className="p-5">
          <h2 className="font-semibold">KanjiVG</h2>
          <p className="mt-1 text-muted">
            Nét viết và thứ tự nét của Kanji, Hiragana và Katakana (dùng cho hoạt ảnh thứ tự nét, chấm bài tập viết và tra chữ bằng nét
            vẽ, kể cả ở chặng chữ cái của lộ trình). Tác giả Ulrich Apel cùng các cộng tác viên, dùng theo giấy phép Creative Commons
            Attribution-ShareAlike 3.0. Dữ liệu đã được rút gọn thành file kanji-strokes.json, kana-strokes.json và phát hành lại theo
            cùng giấy phép.
          </p>
          <a className="mt-2 inline-block text-brand underline" href="https://kanjivg.tagaini.net" target="_blank" rel="noreferrer">
            kanjivg.tagaini.net
          </a>
        </li>
        <li className="p-5">
          <h2 className="font-semibold">Danh sách từ vựng JLPT của Jonathan Waller</h2>
          <p className="mt-1 text-muted">Phân cấp N5 đến N1 của từ vựng, dùng theo giấy phép Creative Commons Attribution.</p>
          <a className="mt-2 inline-block text-brand underline" href="https://www.tanos.co.uk/jlpt/" target="_blank" rel="noreferrer">
            tanos.co.uk/jlpt
          </a>
        </li>
        <li className="p-5">
          <h2 className="font-semibold">KanaDojo</h2>
          <p className="mt-1 text-muted">
            Các danh sách Kanji và từ vựng theo cấp được lấy từ bản tổng hợp của dự án mã nguồn mở KanaDojo. Khu luyện tập cũng lấy cảm
            hứng từ cách chơi của KanaDojo; mã nguồn của trang này do nhóm tự viết.
          </p>
          <a className="mt-2 inline-block text-brand underline" href="https://github.com/lingdojo/kana-dojo" target="_blank" rel="noreferrer">
            github.com/lingdojo/kana-dojo
          </a>
        </li>
      </ul>

      <p className="mt-6 text-sm text-muted">
        Dữ liệu Kanji và từ vựng trong thư mục public/data của dự án (gồm phần nghĩa tiếng Việt nhóm bổ sung) được phát hành lại theo
        Creative Commons Attribution-ShareAlike 4.0, đúng điều kiện của nguồn gốc.
      </p>
    </div>
  );
}
