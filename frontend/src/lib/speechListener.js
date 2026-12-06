// Một lần nghe giọng nói bằng Web Speech API, tách khỏi React để kiểm thử được bằng sự kiện giả.
//
// - continuous = false (mặc định, như trước đây): trình duyệt tự dừng sau một câu, có kết quả cuối là gửi ngay.
// - continuous = true (AI Kaiwa): nghe liên tục, ngập ngừng ngắn không bị cắt; chỉ dừng khi im lặng silenceMs
//   sau lời cuối, hoặc người dùng bấm dừng, hoặc trình duyệt tự ngắt. Lúc dừng ghép các đoạn đã nghe rồi gửi một lần.
//   Trình duyệt tự ngắt hay lỗi mạng giữa chừng vẫn gửi phần đã nghe được (kể cả đoạn chưa kịp chốt).
export function createListener(Recognition, opts = {}) {
  const {
    continuous = false,
    silenceMs = 2000,
    alternatives = 5,
    onStart,
    onInterim,
    onResult,
    onError,
    onEnd,
    timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id) },
  } = opts;

  const r = new Recognition();
  r.lang = "ja-JP";
  r.interimResults = true;
  r.maxAlternatives = alternatives;
  r.continuous = continuous;

  let finals = []; // mỗi đoạn đã chốt: danh sách phương án (phương án 0 là tốt nhất)
  let interim = ""; // đoạn đang nói dở, chưa chốt
  let sent = false; // một lần nghe chỉ gửi một lần
  let timer = null;

  const text = () => finals.map((alts) => alts[0]).join("");
  const deliver = () => {
    if (sent) return;
    let alts = null;
    if (finals.length === 1 && !interim) alts = finals[0];
    else if (finals.length || interim) alts = [text() + interim];
    if (!alts || !alts[0].trim()) return;
    sent = true;
    onResult?.(alts);
  };
  const armSilence = () => {
    timers.clear(timer);
    timer = timers.set(() => {
      try {
        r.stop();
      } catch {
        /* đã dừng */
      }
    }, silenceMs);
  };

  r.onstart = () => onStart?.();
  r.onresult = (e) => {
    if (!continuous) {
      // Giữ nguyên cách cũ (trang Luyện phát âm)
      const res = e.results[e.results.length - 1];
      if (!res.isFinal) return onInterim?.(res[0].transcript);
      onInterim?.("");
      sent = true;
      onResult?.(Array.from(res, (a) => a.transcript));
      return;
    }
    interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) finals.push(Array.from(res, (a) => a.transcript));
      else interim += res[0].transcript;
    }
    onInterim?.(text() + interim);
    armSilence(); // vừa nghe thêm: đếm lại 2 giây im lặng
  };
  r.onerror = (e) => onError?.(e.error);
  r.onend = () => {
    timers.clear(timer);
    if (continuous) {
      onInterim?.("");
      deliver();
    }
    onEnd?.();
  };

  return {
    start: () => r.start(),
    stop: () => r.stop(),
    abort: () => {
      sent = true; // huỷ (rời trang, bấm nghe lại): không gửi gì
      timers.clear(timer);
      r.abort();
    },
  };
}
