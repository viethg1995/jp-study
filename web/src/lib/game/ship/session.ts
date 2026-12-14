// Máy trạng thái một màn Phi thuyền chữ (plan/phi-thuyen-chu Q2). Hàm thuần: thời gian truyền vào qua tick(ms),
// không gọi Date.now() / setTimeout → test được. Giao diện DOM và cảnh 3D cùng đọc trạng thái + gọi type / choose.
import { isCorrect, makeOptions } from "../../quiz/core.ts";
import type { Rng } from "../../quiz/random.ts";
import type { Options } from "../../quiz/types.ts";
import { starsOf } from "../common/env.ts";
import { inputKey, type ShipQuestion } from "./deck.ts";
import { type AnswerMode, BOSS, BOSS_FALLBACK, SLOW_MAX_STARS, START_LIVES, WAVES, type WaveDef } from "./levels.ts";
import type { TypingKind } from "./source.ts";

export interface Rock {
  /** Số thứ tự xuất hiện (khóa DOM / mesh). */
  uid: number;
  q: ShipQuestion;
  /** Làn ngang 0..1 (trái → phải). */
  lane: number;
  /** 0 = vừa xuất hiện ở mép trên, 1 = chạm tàu. */
  progress: number;
  travelMs: number;
  /** Chế độ chọn: 4 lựa chọn (đáp án + nhiễu của deck). */
  options: Options | null;
  /** Đã chọn sai ít nhất một lần (câu tính sai). */
  missed: boolean;
}

export interface Boss {
  queue: ShipQuestion[];
  /** Số câu ban đầu (thanh máu). */
  max: number;
  progress: number;
  options: Options | null;
}

export type ShipEvent =
  | { type: "spawn"; rock: Rock }
  | { type: "shot"; rock: Rock; points: number }
  | { type: "miss"; rock: Rock | null; choice?: string }
  | { type: "typo"; text: string }
  | { type: "crash"; rock: Rock | null }
  | { type: "boss" }
  | { type: "boss-hit"; q: ShipQuestion; points: number; left: number }
  | { type: "boss-next"; q: ShipQuestion }
  | { type: "over"; won: boolean };

export type Phase = "waves" | "boss" | "over";

const POINTS = 10;
const BOSS_POINTS = 20;
const COMBO_STEP = 2;
const COMBO_MAX = 10;

export interface SessionOptions {
  answer: AnswerMode;
  rng: Rng;
  /** Hệ số tốc độ (levels.ts SPEEDS): nhân thời gian bay, khoảng cách sinh, tốc độ trùm; mặc định 1. */
  speed?: number;
  /** Cách gõ của chế độ (mặc định kana). */
  typing?: TypingKind;
  /** Lần lượt đề được bung ra (mỗi sóng ~1/3). */
  questions: readonly ShipQuestion[];
}

export class ShipSession {
  readonly answer: AnswerMode;
  readonly typing: TypingKind;
  /** Hệ số tốc độ (> 1 = chậm hơn mặc định). */
  readonly speed: number;
  readonly questions: readonly ShipQuestion[];
  phase: Phase = "waves";
  lives = START_LIVES;
  score = 0;
  combo = 0;
  bestCombo = 0;
  rocks: Rock[] = [];
  boss: Boss | null = null;
  /** Kết quả lần đầu của mỗi từ (id → đúng?) — chấm sao + ghi câu hay sai. */
  readonly results = new Map<string, boolean>();
  /** Số lần thiên thạch / trùm chạm tàu. */
  crashes = 0;
  typos = 0;
  /** Thắng (qua trùm) hay thua (hết mạng / dừng). */
  won = false;
  private next = 0;
  private uid = 0;
  private sinceSpawn = Infinity;
  private readonly rng: Rng;

  constructor(o: SessionOptions) {
    if (o.questions.length === 0) throw new Error("ship: màn không có từ nào");
    this.answer = o.answer;
    this.typing = o.typing ?? "kana";
    this.speed = o.speed && o.speed > 0 ? o.speed : 1;
    this.questions = o.questions;
    this.rng = o.rng;
  }

  get isOver(): boolean {
    return this.phase === "over";
  }
  get total(): number {
    return this.questions.length;
  }
  get correct(): number {
    return [...this.results.values()].filter(Boolean).length;
  }
  /** Số từ đã xong (bắn trúng / chạm tàu). */
  done = 0;
  /** Sóng hiện tại (0..2) theo số từ đã bung. */
  get wave(): number {
    const per = Math.ceil(this.total / 3);
    return Math.min(2, Math.floor(Math.max(0, this.next - 1) / per));
  }
  private waveDef(): WaveDef {
    const per = Math.ceil(this.total / 3);
    const w = WAVES[this.answer][Math.min(2, Math.floor(this.next / per))]!;
    return { ...w, travelMs: w.travelMs * this.speed, gapMs: w.gapMs * this.speed };
  }
  /** Câu đang hỏi ở chế độ chọn / trùm. */
  get target(): ShipQuestion | null {
    if (this.phase === "boss") return this.boss?.queue[0] ?? null;
    return this.answer === "pick" ? (this.rocks[0]?.q ?? null) : null;
  }
  get targetOptions(): Options | null {
    if (this.phase === "boss") return this.boss?.options ?? null;
    return this.answer === "pick" ? (this.rocks[0]?.options ?? null) : null;
  }

  private options(q: ShipQuestion): Options | null {
    return this.answer === "pick" ? makeOptions(q, this.rng) : null;
  }

  private spawn(): Rock {
    const def = this.waveDef();
    const q = this.questions[this.next++]!;
    // làn tránh làn của thiên thạch đang bay
    let lane = 0.5;
    for (let i = 0; i < 8; i++) {
      lane = 0.1 + this.rng() * 0.8;
      if (this.rocks.every((r) => Math.abs(r.lane - lane) > 0.18)) break;
    }
    const rock: Rock = { uid: ++this.uid, q, lane, progress: 0, travelMs: def.travelMs, options: this.options(q), missed: false };
    this.rocks.push(rock);
    this.sinceSpawn = 0;
    return rock;
  }

  private hitStreak(base: number): number {
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const pts = base + COMBO_STEP * Math.min(this.combo - 1, COMBO_MAX);
    this.score += pts;
    return pts;
  }

  private loseLife(): ShipEvent[] {
    this.combo = 0;
    this.crashes++;
    this.lives--;
    if (this.lives <= 0) return this.finish(false);
    return [];
  }

  private finish(won: boolean): ShipEvent[] {
    this.phase = "over";
    this.won = won;
    this.rocks = [];
    return [{ type: "over", won }];
  }

  private startBoss(): ShipEvent[] {
    const missed = this.questions.filter((q) => this.results.get(q.id) === false);
    const queue = missed.length > 0 ? missed : this.questions.slice(0, BOSS_FALLBACK);
    this.phase = "boss";
    this.boss = { queue: [...queue], max: queue.length, progress: 0, options: this.options(queue[0]!) };
    return [{ type: "boss" }];
  }

  /** Thời gian trôi `dt` ms (controller không gọi khi tạm dừng). */
  tick(dt: number): ShipEvent[] {
    if (this.phase === "over") return [];
    const ev: ShipEvent[] = [];
    if (this.phase === "boss") {
      const b = this.boss!;
      b.progress += dt / (BOSS.travelMs[this.answer] * this.speed);
      if (b.progress >= 1) {
        b.progress = BOSS.crashReset;
        ev.push({ type: "crash", rock: null }, ...this.loseLife());
      }
      return ev;
    }
    for (const r of [...this.rocks]) {
      r.progress += dt / r.travelMs;
      if (r.progress >= 1) {
        this.rocks.splice(this.rocks.indexOf(r), 1);
        this.done++;
        if (!this.results.has(r.q.id)) this.results.set(r.q.id, false);
        ev.push({ type: "crash", rock: r }, ...this.loseLife());
        if (this.isOver) return ev;
      }
    }
    this.sinceSpawn += dt;
    const def = this.waveDef();
    if (this.next < this.total && this.rocks.length < def.maxActive && (this.sinceSpawn >= def.gapMs || this.rocks.length === 0)) {
      ev.push({ type: "spawn", rock: this.spawn() });
    }
    if (this.next >= this.total && this.rocks.length === 0) ev.push(...this.startBoss());
    return ev;
  }

  /** Chế độ gõ: chuỗi gõ (romaji / kana). Trúng thiên thạch gần tàu nhất có cách đọc khớp; không khớp → mất combo. */
  type(input: string): ShipEvent[] {
    if (this.phase === "over") return [];
    const key = inputKey(input, this.typing);
    if (key === null) return [];
    if (this.phase === "boss") {
      const q = this.boss!.queue[0]!;
      return q.keys.includes(key) ? this.bossHit() : this.bossMiss(input);
    }
    const hit = this.rocks.filter((r) => r.q.keys.includes(key)).sort((a, b) => b.progress - a.progress)[0];
    if (!hit) {
      this.typos++;
      this.combo = 0;
      return [{ type: "typo", text: input }];
    }
    return [this.shoot(hit)];
  }

  private shoot(r: Rock): ShipEvent {
    this.rocks.splice(this.rocks.indexOf(r), 1);
    this.done++;
    if (!this.results.has(r.q.id)) this.results.set(r.q.id, !r.missed);
    return { type: "shot", rock: r, points: this.hitStreak(POINTS) };
  }

  /** Chế độ chọn / câu không gõ được: chọn lựa chọn thứ `i` của câu đang hỏi (thiên thạch đầu tiên hoặc trùm). */
  choose(i: number): ShipEvent[] {
    if (this.phase === "over") return [];
    const opts = this.targetOptions;
    const choice = opts?.options[i];
    if (choice === undefined) return [];
    if (this.phase === "boss") {
      return isCorrect(this.boss!.queue[0]!, choice) ? this.bossHit() : this.bossMiss(choice);
    }
    const r = this.rocks[0]!;
    if (isCorrect(r.q, choice)) return [this.shoot(r)];
    r.missed = true;
    this.results.set(r.q.id, false);
    this.combo = 0;
    // chọn sai → thiên thạch lao nhanh hơn
    r.travelMs = Math.max(2500 * this.speed, r.travelMs * 0.75);
    return [{ type: "miss", rock: r, choice }];
  }

  private bossHit(): ShipEvent[] {
    const b = this.boss!;
    const q = b.queue.shift()!;
    const points = this.hitStreak(BOSS_POINTS);
    b.progress = Math.max(0, b.progress - BOSS.push);
    const ev: ShipEvent[] = [{ type: "boss-hit", q, points, left: b.queue.length }];
    if (b.queue.length === 0) return [...ev, ...this.finish(true)];
    b.options = this.options(b.queue[0]!);
    ev.push({ type: "boss-next", q: b.queue[0]! });
    return ev;
  }

  private bossMiss(choice: string): ShipEvent[] {
    this.combo = 0;
    const b = this.boss!;
    // câu sai xuống cuối hàng đợi (gặp lại sau)
    if (b.queue.length > 1) {
      b.queue.push(b.queue.shift()!);
      b.options = this.options(b.queue[0]!);
    }
    return [{ type: "miss", rock: null, choice }, { type: "boss-next", q: b.queue[0]! }];
  }

  /** Người chơi dừng giữa chừng. */
  quit(): ShipEvent[] {
    return this.phase === "over" ? [] : this.finish(false);
  }
}

export interface ShipSummary {
  total: number;
  correct: number;
  crashes: number;
  typos: number;
  score: number;
  bestCombo: number;
  won: boolean;
  stars: 0 | 1 | 2 | 3;
  /** Từ sai (lần đầu), theo thứ tự đề. */
  missed: ShipQuestion[];
}

/** Sao: thua 0 · qua màn 1 · đúng ≥ 80% 2 · đúng hết + không lần nào chạm tàu 3; tốc độ chậm hơn Vừa → tối đa 2. */
export function summarize(s: ShipSession): ShipSummary {
  const correct = s.correct;
  return {
    total: s.total,
    correct,
    crashes: s.crashes,
    typos: s.typos,
    score: s.score,
    bestCombo: s.bestCombo,
    won: s.won,
    stars: Math.min(starsOf(!s.won, correct, s.total, s.crashes === 0), s.speed > 1 ? SLOW_MAX_STARS : 3) as ShipSummary["stars"],
    missed: s.questions.filter((q) => s.results.get(q.id) === false),
  };
}
