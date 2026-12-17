// Hiệu ứng âm thanh game dùng chung (plan/cua-hang-dem Q5, plan/phi-thuyen-chu Q1): sinh bằng WebAudio (oscillator), không file asset.
// AudioContext chỉ tạo khi gọi lần đầu — gọi từ thao tác của người dùng (trình duyệt chặn tự phát).
import { pickJaVoice } from "../../audio.ts";

export type Sfx = "ok" | "bad" | "bell" | "coin" | "pick" | "drop" | "win" | "shoot" | "boom" | "hit" | "lose" | "switch" | "whistle" | "pass" | "derail" | "arrive";

// [tần số Hz, thời điểm bắt đầu s, độ dài s, dạng sóng]
type Note = [number, number, number, OscillatorType];
const SOUNDS: Record<Sfx, Note[]> = {
  ok: [[660, 0, 0.12, "triangle"], [880, 0.1, 0.18, "triangle"]],
  bad: [[220, 0, 0.18, "square"], [180, 0.15, 0.25, "square"]],
  bell: [[1320, 0, 0.5, "sine"], [990, 0.12, 0.6, "sine"]],
  coin: [[988, 0, 0.08, "square"], [1319, 0.07, 0.2, "square"]],
  pick: [[520, 0, 0.06, "triangle"]],
  drop: [[360, 0, 0.07, "triangle"]],
  shoot: [[1200, 0, 0.05, "square"], [700, 0.03, 0.08, "square"]],
  boom: [[140, 0, 0.18, "sawtooth"], [90, 0.06, 0.25, "sawtooth"]],
  hit: [[300, 0, 0.12, "sawtooth"], [150, 0.1, 0.3, "square"]],
  lose: [[440, 0, 0.2, "triangle"], [349, 0.18, 0.2, "triangle"], [262, 0.36, 0.4, "triangle"]],
  // Bẻ ghi đường ray: cần ghi "cạch", còi tàu hai tiếng (hợp âm), qua ghi, đâm ụ chắn, chuông vào ga
  switch: [[950, 0, 0.03, "square"], [420, 0.03, 0.06, "square"]],
  whistle: [[622, 0, 0.16, "triangle"], [740, 0, 0.16, "triangle"], [622, 0.22, 0.45, "triangle"], [740, 0.22, 0.45, "triangle"]],
  pass: [[784, 0, 0.1, "triangle"], [1047, 0.08, 0.16, "triangle"]],
  derail: [[170, 0, 0.16, "sawtooth"], [110, 0.06, 0.3, "sawtooth"], [70, 0.12, 0.4, "square"]],
  arrive: [[784, 0, 0.3, "sine"], [659, 0.22, 0.3, "sine"], [523, 0.44, 0.3, "sine"], [784, 0.7, 0.6, "sine"], [1047, 0.7, 0.6, "sine"]],
  win: [[523, 0, 0.15, "triangle"], [659, 0.13, 0.15, "triangle"], [784, 0.26, 0.15, "triangle"], [1047, 0.39, 0.35, "triangle"]],
};

let ctx: AudioContext | null = null;
/** Đầu ra chung qua bộ nén: hiệu ứng to (user 2026-12-15: laptop 50% không nghe thấy) mà không vỡ tiếng. */
let out: AudioNode | null = null;
let enabled = true;
const PEAK = 0.35;
/** Hệ số âm lượng riêng (thiếu = 1). Bắn / nổ lặp liên tục khi trả lời đúng → nhỏ hơn để không át nhạc nền. */
const GAIN: Partial<Record<Sfx, number>> = { shoot: 0.35, boom: 0.35, switch: 0.3, pass: 0.4, whistle: 0.4, derail: 0.7 };

export function soundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (!on) stopVoice();
}

export function playSfx(kind: Sfx): void {
  if (!enabled || typeof AudioContext === "undefined") return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 4;
      comp.connect(ctx.destination);
      out = comp;
    }
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime;
    for (const [freq, start, dur, type] of SOUNDS[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + start);
      gain.gain.exponentialRampToValueAtTime(PEAK * (GAIN[kind] ?? 1), t0 + start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      osc.connect(gain).connect(out ?? ctx.destination);
      osc.start(t0 + start);
      osc.stop(t0 + start + dur + 0.02);
    }
  } catch {
    /* không có âm thanh → bỏ qua */
  }
}

const synth = (): SpeechSynthesis | null => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

/** Máy có giọng tiếng Nhật (Web Speech) không. Danh sách giọng có thể tải chậm → gọi lại khi `voiceschanged`. */
export function hasJaVoice(): boolean {
  const s = synth();
  return !!s && !!pickJaVoice(s.getVoices());
}

/** Gọi `cb` khi danh sách giọng thay đổi (Chrome tải giọng bất đồng bộ). */
export function onVoicesChanged(cb: () => void): void {
  synth()?.addEventListener?.("voiceschanged", cb);
}

/** Đọc câu (kana) bằng giọng ja của máy; không có giọng / tắt âm thanh → không làm gì (cũng không gọi `onEnd`).
 *  `onEnd`: đọc xong / lỗi / bị ngắt (vd hạ nhạc nền trong lúc đọc). Trả về true khi đã bắt đầu đọc. */
export function speakJa(text: string, rate = 0.9, onEnd?: () => void): boolean {
  const s = synth();
  if (!enabled || !s || !text) return false;
  const voice = pickJaVoice(s.getVoices());
  if (!voice) return false;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = rate;
  if (onEnd) {
    let done = false;
    const end = (): void => {
      if (done) return;
      done = true;
      onEnd();
    };
    u.addEventListener("end", end);
    u.addEventListener("error", end);
  }
  s.speak(u);
  return true;
}

export function stopVoice(): void {
  synth()?.cancel();
}
