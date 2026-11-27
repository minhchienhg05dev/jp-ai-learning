# Dữ liệu luyện tập Kanji và từ vựng

| File | Nội dung | Số mục |
|---|---|---|
| `kanji-n5.json`, `kanji-n4.json`, `kanji-n3.json` | Kanji theo cấp: chữ (`c`), âm Hán Việt (`hv`), nghĩa tiếng Việt (`vi`), âm On (`on`), âm Kun (`kun`), nghĩa tiếng Anh gốc (`en`) | 80, 167, 370 |
| `vocab-n5.json`, `vocab-n4.json`, `vocab-n3.json` | Từ vựng theo cấp: từ (`w`), cách đọc (`r`), nghĩa tiếng Việt (`vi`), nghĩa tiếng Anh gốc (`en`) | 683, 640, 1730 |
| `kanji-strokes.json` | Nét viết của 617 chữ Kanji N5 - N3: đường nét SVG theo thứ tự viết (`s`, khung 109 x 109) và các bộ phận cấu thành (`p`) | 617 |
| `kana-strokes.json` | Nét viết của 178 chữ Hiragana, Katakana (gồm âm đục, chữ nhỏ, dấu ー) cho chặng chữ cái: cùng định dạng, `p` để trống | 178 |

## Nguồn

- Danh sách Kanji, từ vựng theo cấp lấy từ bản tổng hợp của dự án KanaDojo (https://github.com/lingdojo/kana-dojo).
- Cách đọc và nghĩa tiếng Anh của Kanji: KANJIDIC2; mã và nghĩa từ vựng: JMdict. Cả hai thuộc Electronic Dictionary Research and Development Group (EDRDG), giấy phép Creative Commons Attribution-ShareAlike 4.0 (https://www.edrdg.org/edrdg/licence.html).
- Phân cấp từ vựng JLPT: danh sách của Jonathan Waller (https://www.tanos.co.uk/jlpt/), giấy phép Creative Commons Attribution.
- Âm Hán Việt và nghĩa tiếng Việt: nhóm dự án dịch và bổ sung.
- Nét viết Kanji, Kana (`kanji-strokes.json`, `kana-strokes.json`): KanjiVG của Ulrich Apel và cộng tác viên (https://kanjivg.tagaini.net), giấy phép Creative Commons Attribution-ShareAlike 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). File được rút gọn từ các file SVG gốc và phát hành lại theo cùng giấy phép.

## Giấy phép

Các file JSON trong thư mục này phát hành theo Creative Commons Attribution-ShareAlike 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), đúng điều kiện của dữ liệu gốc. Dùng lại thì ghi nguồn như trên.
