// Bộ nhận diện Ekigo 駅語: câu chuyện tên, logo, màu, chữ, thành phần đặc trưng, giọng văn.
import { motion } from "motion/react";
import { Check, Copy, RotateCcw } from "lucide-react";
import { useState } from "react";
import BackBar, { Crumb } from "../../components/BackButton";
import { LogoMark, Wordmark } from "../../components/brand/Logo";
import { Reveal, Stagger, TiltCard, staggerItem } from "../../components/fx";
import { LineMark, LineStripe, StationCode, Stamp } from "../../components/transit";
import { BRAND, BRAND_COLORS, LINE_COLORS } from "../../brand";

function Section({ id, kicker, title, children }) {
  return (
    <section id={id} className="mt-16 scroll-mt-24">
      <Reveal>
        <p className="font-jp text-sm font-bold text-brand">{kicker}</p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
      </Reveal>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Swatch({ name, hex, use }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* trình duyệt chặn clipboard: bỏ qua */
    }
  };
  return (
    <motion.button variants={staggerItem} onClick={copy} className="lift panel group overflow-hidden text-left" title={`Sao chép ${hex}`}>
      <span className="block h-24" style={{ background: hex }} />
      <span className="flex items-center justify-between gap-2 p-3">
        <span className="min-w-0">
          <span className="block font-semibold">{name}</span>
          <span className="block font-mono text-sm text-muted">{hex}</span>
        </span>
        {copied ? <Check size={16} className="text-ok" /> : <Copy size={16} className="text-muted opacity-0 transition-opacity group-hover:opacity-100" />}
      </span>
      {use && <span className="block px-3 pb-3 text-xs text-muted">{use}</span>}
    </motion.button>
  );
}

const VOICE = [
  ["Nói như một người bạn đi cùng chuyến tàu", "Bạn qua ga rồi! Ga sau là Bài 3.", "Chúc mừng người dùng đã hoàn thành xuất sắc bài học số 2."],
  ["Ngắn, rõ, có việc cụ thể để làm", "Học tiếp: Kanji", "Hãy tiếp tục hành trình chinh phục tiếng Nhật đầy thú vị!"],
  ["Sai thì chỉ cách sửa, không trách", "Chưa đúng: 好き đi với が, không đi với を.", "Sai rồi! Bạn cần cố gắng hơn."],
];

export default function BrandPage() {
  const [replay, setReplay] = useState(0);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <BackBar className="mb-6">
        <Crumb last>Bộ nhận diện</Crumb>
      </BackBar>

      {/* Hero */}
      <div className="panel bg-dots relative overflow-hidden p-8 sm:p-12">
        <div className="flex flex-col items-center gap-8 text-center sm:flex-row sm:text-left">
          <button onClick={() => setReplay((n) => n + 1)} className="group relative shrink-0" title="Xem lại hiệu ứng logo">
            <LogoMark key={replay} size={168} animate />
            <RotateCcw size={16} className="absolute -right-2 -top-2 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
          </button>
          <div>
            <motion.h1
              className="text-5xl font-extrabold tracking-tight sm:text-7xl"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              {BRAND.name}
              <span className="ml-3 font-jp text-3xl text-brand sm:text-5xl">{BRAND.jp}</span>
            </motion.h1>
            <motion.p className="mt-3 text-xl font-medium" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
              {BRAND.tagline}
            </motion.p>
            <p className="mt-1 text-muted">
              Đọc là <span className="font-jp">{BRAND.reading}</span> (ê-ki-gô) · {BRAND.descriptor}
            </p>
          </div>
        </div>
        <LineStripe className="absolute inset-x-0 bottom-0 h-1.5" />
      </div>

      <Section id="cau-chuyen" kicker="物語" title="Câu chuyện tên gọi">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ["駅", "eki · nhà ga", "Mỗi bài học là một ga. Đến ga nào, học xong ga đó rồi mới đi tiếp."],
            ["語", "go · ngôn ngữ", "Đích đến là dùng được tiếng Nhật, không chỉ thuộc lòng."],
            ["済", "sumi · đã xong", "Qua ga thì được đóng dấu 済, như dấu soát vé ở ga Nhật."],
          ].map(([c, r, t], i) => (
            <Reveal key={c} delay={i * 0.08}>
              <TiltCard className="panel h-full p-6">
                <p className="font-jp text-6xl font-bold text-brand">{c}</p>
                <p className="mt-2 font-semibold">{r}</p>
                <p className="mt-1 text-sm text-muted">{t}</p>
              </TiltCard>
            </Reveal>
          ))}
        </div>
        <p className="mt-4 max-w-prose text-muted">{BRAND.story}</p>
      </Section>

      <Section id="logo" kicker="ロゴ" title="Logo">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <Reveal className="panel p-6">
            <div className="flex items-center gap-6">
              <LogoMark size={112} />
              <ul className="space-y-2 text-sm">
                <li><b>Vòng tròn:</b> biển ga, nơi dừng chân của mỗi bài.</li>
                <li><b>Thanh ngang:</b> đường ray nối các ga thành lộ trình.</li>
                <li><b>Chấm đỏ:</b> “bạn đang ở đây”.</li>
                <li><b>Năm vạch màu:</b> năm tuyến N5 → N1.</li>
              </ul>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="grid grid-cols-2 gap-3">
            <div className="flex items-center justify-center rounded-2xl bg-[#0D1424] p-5" data-theme="ga-dem">
              <span className="flex items-center gap-2" style={{ "--brand": "#FFB547", "--on-brand": "#0D1424", "--ink": "#F4F1EA", "--muted": "#9AA6BD" }}>
                <LogoMark size={40} />
                <Wordmark sub={false} />
              </span>
            </div>
            <div className="flex items-center justify-center rounded-2xl bg-[#F4F1EA] p-5">
              <span className="flex items-center gap-2" style={{ "--brand": "#0D1424", "--on-brand": "#FFB547", "--ink": "#0D1424", "--muted": "#55607A" }}>
                <LogoMark size={40} />
                <Wordmark sub={false} />
              </span>
            </div>
            <div className="col-span-2 flex items-end justify-around rounded-2xl border border-line p-4">
              {[64, 40, 24, 16].map((s) => (
                <span key={s} className="flex flex-col items-center gap-1 text-xs text-muted">
                  <LogoMark size={s} />
                  {s}px
                </span>
              ))}
            </div>
          </Reveal>
        </div>
        <p className="mt-3 text-sm text-muted">
          Chừa khoảng trống quanh logo ít nhất bằng bán kính vòng tròn. Không kéo méo, không đổi màu vạch tuyến, không đặt logo lên ảnh rối mắt.
        </p>
      </Section>

      <Section id="mau" kicker="色" title="Màu sắc">
        <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {BRAND_COLORS.map((c) => (
            <Swatch key={c.hex} {...c} />
          ))}
        </Stagger>
        <h3 className="mt-8 font-bold">Màu tuyến JLPT</h3>
        <p className="text-sm text-muted">Mỗi cấp một màu, dùng thống nhất cho mã ga, đường ray, huy hiệu cấp độ.</p>
        <Stagger className="mt-3 grid grid-cols-5 gap-2">
          {LINE_COLORS.map((c) => (
            <motion.div key={c.level} variants={staggerItem} className="overflow-hidden rounded-xl border border-line">
              <div className="flex h-16 items-center justify-center text-lg font-extrabold text-white" style={{ background: c.hex }}>
                {c.level}
              </div>
              <p className="p-2 text-center font-mono text-xs text-muted">{c.hex}</p>
            </motion.div>
          ))}
        </Stagger>
        <p className="mt-3 text-sm text-muted">
          Trong trang web, màu đổi theo 8 theme (Ga đêm, Sân ga ban ngày, Sakura...). Code chỉ dùng tên token như{" "}
          <code className="rounded bg-surface-2 px-1">bg-brand</code>, <code className="rounded bg-surface-2 px-1">text-n5</code>, không gắn mã màu rời.
        </p>
      </Section>

      <Section id="chu" kicker="文字" title="Kiểu chữ">
        <div className="grid gap-4 md:grid-cols-2">
          <Reveal className="panel p-6">
            <p className="text-sm text-muted">Chữ Việt và Latin</p>
            <p className="mt-2 text-4xl font-extrabold tracking-tight">Be Vietnam Pro</p>
            <p className="mt-3 text-lg">Mỗi ga một bước tiếng Nhật.</p>
            <p className="mt-1 text-sm text-muted">Tiêu đề: 800 · Nội dung: 400 - 500 · Có đủ dấu tiếng Việt.</p>
          </Reveal>
          <Reveal delay={0.1} className="panel p-6">
            <p className="text-sm text-muted">Chữ Nhật</p>
            <p className="mt-2 font-jp text-4xl font-bold">駅語で日本語</p>
            <p className="mt-3 font-jp text-lg">次は、あなたの駅です。</p>
            <p className="mt-1 text-sm text-muted">Zen Kaku Gothic New mặc định; học viên chọn thêm Klee One, Zen Maru Gothic, Shippori Mincho.</p>
          </Reveal>
        </div>
        <Reveal className="mt-4 rounded-2xl bg-board p-6">
          <p className="font-led text-2xl tracking-[0.2em] text-led">{"次は\u3000N5\u3000入門\u300015:42"}</p>
          <p className="mt-1 text-sm text-led/70">Chữ LED (DotGothic16) chỉ dùng cho bảng giờ tàu, không dùng cho nội dung học.</p>
        </Reveal>
      </Section>

      <Section id="thanh-phan" kicker="部品" title="Thành phần đặc trưng">
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [<StationCode key="a" level="N5" number={1} size="lg" />, "Mã ga", "Mỗi bài có mã như biển số ga Tokyo: cấp độ + số bài."],
            [<Stamp key="b" caption="92%" />, "Dấu 済", "Đóng khi qua ga, kèm điểm cao nhất."],
            [<LineMark key="c" level="N4" />, "Huy hiệu tuyến", "Chỉ cấp độ JLPT ở mọi nơi."],
            [<div key="d" className="w-28 overflow-hidden rounded-full"><LineStripe className="h-2" /></div>, "Dải 5 màu", "Đầu và chân trang; đoàn tàu nhỏ chạy theo vị trí cuộn."],
          ].map(([el, name, desc]) => (
            <motion.div key={name} variants={staggerItem} className="lift panel flex flex-col items-start gap-3 p-5">
              <div className="flex h-16 items-center">{el}</div>
              <p className="font-semibold">{name}</p>
              <p className="text-sm text-muted">{desc}</p>
            </motion.div>
          ))}
        </Stagger>
      </Section>

      <Section id="giong-van" kicker="話し方" title="Giọng văn">
        <div className="space-y-3">
          {VOICE.map(([rule, good, bad], i) => (
            <Reveal key={rule} delay={i * 0.06} className="panel grid gap-3 p-5 md:grid-cols-[1fr_1fr_1fr] md:items-center">
              <p className="font-semibold">{rule}</p>
              <p className="rounded-lg border border-ok/40 bg-ok/10 p-3 text-sm">
                <b className="text-ok">Nên:</b> {good}
              </p>
              <p className="rounded-lg border border-err/40 bg-err/10 p-3 text-sm">
                <b className="text-err">Tránh:</b> {bad}
              </p>
            </Reveal>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">
          Xưng “bạn”. Không dùng chữ in hoa toàn bộ, không dùng quá một dấu chấm than. Nội dung do AI tạo luôn có nhãn “AI tạo”.
        </p>
      </Section>
    </div>
  );
}
