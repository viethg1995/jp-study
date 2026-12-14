// Nhạc nền game tự sinh bằng WebAudio (user 2026-12-15, game phi thuyền): không file asset. Lớp đệm (pad) + bass +
// arpeggio + nhịp nhẹ (kick / hi-hat), lặp vô hạn theo vòng hợp âm. Nhịp nhanh dần theo sóng; trùm → vòng hợp âm căng
// hơn + bass dày hơn; tạm dừng → nhỏ lại. AudioContext riêng (không đụng sfx.ts của game Cửa hàng), chỉ tạo khi gọi
// `musicStart` — gọi từ thao tác của người dùng (trình duyệt chặn tự phát).

// Hợp âm: [gốc MIDI, quãng 3 (3 = thứ, 4 = trưởng)]
type Chord = [number, 3 | 4];
// Am – F – C – G (vòng i–VI–III–VII, giọng "không gian")
const CALM: Chord[] = [[57, 3], [53, 4], [60, 4], [55, 4]];
// trùm: Am – B♭ – Am – E (nửa cung căng)
const BOSS: Chord[] = [[57, 3], [58, 4], [57, 3], [52, 4]];

const STEPS = 16; // nốt móc kép / ô nhịp
const LOOKAHEAD = 0.15; // giây lên lịch trước
const TICK_MS = 30;
const VOL = 0.9;
const VOL_DUCK = 0.25;

const midi = (n: number): number => 440 * 2 ** ((n - 69) / 12);

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let enabled = true;
/** Game đang muốn phát (đang ở màn chơi). */
let wanted = false;
let ducked = false;
let timer = 0;
let nextTime = 0;
let step = 0;
let bar = 0;
let bpm = 96;
let boss = false;

function ensure(): boolean {
  if (typeof AudioContext === "undefined") return false;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0;
      // bộ nén: nhạc to mà không vỡ tiếng khi kick + bass + pad trùng nhau
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      master.connect(comp).connect(ctx.destination);
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // tab ẩn → im hẳn (không phát nhỏ ở tab nền)
      document.addEventListener("visibilitychange", () => {
        if (!ctx) return;
        if (document.hidden) void ctx.suspend();
        else if (timer) void ctx.resume();
      });
    }
    if (ctx.state === "suspended") void ctx.resume();
    return true;
  } catch {
    return false;
  }
}

function tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, attack = 0.01, cutoff = 0): void {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out: AudioNode = osc;
  if (cutoff) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = cutoff;
    out = osc.connect(f);
  }
  out.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function kick(t: number): void {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.frequency.setValueAtTime(110, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.22);
}

function hat(t: number, vol: number): void {
  if (!ctx || !master || !noise) return;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 7000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + 0.06);
}

function scheduleStep(t: number): void {
  const prog = boss ? BOSS : CALM;
  const [root, third] = prog[bar % prog.length]!;
  const chord = [root, root + third, root + 7];
  const sixteenth = 60 / bpm / 4;
  if (step === 0) {
    // pad: cả ô nhịp, lọc thấp cho mềm
    for (const n of chord) tone(midi(n), t, sixteenth * STEPS * 1.05, "sawtooth", 0.05, 0.35, boss ? 1400 : 900);
  }
  // bass: phách 1 + 3 (trùm: mỗi phách)
  if (step % (boss ? 4 : 8) === 0) tone(midi(root - 24), t, sixteenth * 3, "triangle", 0.35, 0.01, 600);
  // arpeggio: móc đơn, đi lên rồi xuống qua 2 quãng tám
  if (step % 2 === 0) {
    const seq = [0, 1, 2, 3, 2, 1, 0, 2];
    const i = seq[(step / 2) % seq.length]!;
    const n = i === 3 ? root + 12 : chord[i]!;
    tone(midi(n + 12), t, sixteenth * 1.6, boss ? "square" : "triangle", boss ? 0.035 : 0.06, 0.005, boss ? 2600 : 0);
  }
  // nhịp nhẹ
  if (step % 8 === 0) kick(t);
  if (step % 4 === 2) hat(t, 0.05);
  else if (boss && step % 2 === 1) hat(t, 0.02);
}

function pump(): void {
  if (!ctx) return;
  while (nextTime < ctx.currentTime + LOOKAHEAD) {
    scheduleStep(nextTime);
    nextTime += 60 / bpm / 4;
    step = (step + 1) % STEPS;
    if (step === 0) bar++;
  }
}

function fadeTo(v: number, sec = 0.4): void {
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(v, now + sec);
}

function run(): void {
  if (timer || !enabled || !wanted || !ensure() || !ctx) return;
  step = 0;
  bar = 0;
  nextTime = ctx.currentTime + 0.05;
  fadeTo(ducked ? VOL_DUCK : VOL, 0.8);
  pump();
  timer = window.setInterval(pump, TICK_MS);
}

function halt(): void {
  if (!timer) return;
  clearInterval(timer);
  timer = 0;
  fadeTo(0, 0.3);
}

/** Bắt đầu phát (vào màn chơi). Tắt nhạc → chỉ ghi nhận, bật lại thì phát. */
export function musicStart(): void {
  wanted = true;
  ducked = false;
  boss = false;
  bpm = 96;
  halt();
  run();
}

/** Dừng hẳn (kết thúc màn / về thiết lập). */
export function musicStop(): void {
  wanted = false;
  halt();
}

export function musicEnabled(): boolean {
  return enabled;
}

export function setMusicEnabled(on: boolean): void {
  enabled = on;
  if (on) run();
  else halt();
}

/** Sóng 0.. → nhịp nhanh dần; trùm → vòng hợp âm căng + nhanh nhất. */
export function setMusicIntensity(wave: number, isBoss: boolean): void {
  bpm = isBoss ? 132 : 96 + Math.min(3, Math.max(0, wave)) * 10;
  boss = isBoss;
}

/** Tạm dừng → nhạc nhỏ lại (không tắt). */
export function setMusicDucked(on: boolean): void {
  ducked = on;
  if (timer) fadeTo(on ? VOL_DUCK : VOL, 0.3);
}
