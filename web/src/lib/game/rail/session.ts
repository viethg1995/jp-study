// Luật chơi Bẻ ghi đường ray (plan/be-ghi-duong-ray Q2): máy trạng thái thuần, không DOM, thời gian đưa vào qua tick(ms).
//   run ─(điểm chốt / commit)→ locked ─(tới ghi)→ đúng: pass ─(PASS_MS)→ run
//                                               → sai / chưa chọn: derail ─resume()→ run, hoặc over khi hết mạng
//   hết ngã rẽ và hết câu quay lại → arrive ─(ARRIVE_MS)→ over (thắng)
import type { Rng } from "../../quiz/random.ts";
import type { Options } from "../../quiz/types.ts";
import { starsOf } from "../common/env.ts";
import { SLOW_MAX_STARS } from "../common/speed.ts";
import { branches, type RailQuestion } from "./deck.ts";

export const START_LIVES = 5;
export const LEGS = 3;
/** Quá mốc này của đoạn đường → khóa ghi. */
export const LOCK_AT = 0.92;
/** Chốt sớm → phần đường còn lại chạy nhanh gấp bấy nhiêu. */
export const BOOST = 5;
/** Chuyển cảnh sau khi đúng / vào ga (ms) — không tính giờ, không nhân hệ số tốc độ. */
export const PASS_MS = 700;
export const ARRIVE_MS = 2000;
/** Câu sai quay lại sau bấy nhiêu ngã rẽ chính. */
export const RETRY_AFTER = 3;
export const POINTS = 10;
const COMBO_STEP = 2;
const COMBO_MAX = 10;

/** Thời gian chạy tới ghi (ms, tốc độ Vừa) theo chặng. */
export const TRAVEL_MS = {
  form: [10000, 8000, 6500],
  group: [7000, 5500, 4500],
} as const;

export type RailPhase = "run" | "locked" | "pass" | "derail" | "arrive" | "over";
export type Branch = 0 | 1 | 2;

export interface Junction {
  q: RailQuestion;
  options: Options;
  /** Câu sai quay lại ("Ôn lại"). */
  retry: boolean;
  /** Chặng 0–2. */
  leg: number;
  travelMs: number;
}

export type RailEvent =
  | { type: "junction"; junction: Junction }
  | { type: "switch"; selected: Branch }
  | { type: "lock"; selected: Branch | null }
  | { type: "pass"; junction: Junction; points: number }
  | { type: "derail"; junction: Junction; selected: Branch | null; lives: number }
  | { type: "arrive" }
  | { type: "over"; won: boolean };

export interface RailSessionOptions {
  questions: readonly RailQuestion[];
  rng: Rng;
  /** Hệ số tốc độ (common/speed.ts): 2 = chậm gấp đôi; mặc định 1. */
  speed?: number;
}

export class RailSession {
  readonly questions: readonly RailQuestion[];
  readonly speed: number;
  phase: RailPhase = "run";
  /** null chỉ khi chưa start() hoặc màn không có câu. */
  junction: Junction | null = null;
  /** 0..1 tới ghi. */
  progress = 0;
  selected: Branch | null = null;
  lives = START_LIVES;
  score = 0;
  combo = 0;
  bestCombo = 0;
  won = false;
  /** ID câu → đúng ở lần ĐẦU (câu quay lại không ghi đè). */
  readonly results = new Map<string, boolean>();

  private readonly rng: Rng;
  /** Số ngã rẽ chính đã ra. */
  private asked = 0;
  private boosted = false;
  /** Thời gian còn lại của pass / arrive. */
  private wait = 0;
  private readonly retries: { q: RailQuestion; due: number }[] = [];

  constructor(o: RailSessionOptions) {
    this.questions = o.questions;
    this.rng = o.rng;
    this.speed = o.speed && o.speed > 0 ? o.speed : 1;
  }

  get total(): number {
    return this.questions.length;
  }
  /** Ngã rẽ chính thứ mấy (1..total) — HUD "7/15". */
  get number(): number {
    return this.asked;
  }
  get isOver(): boolean {
    return this.phase === "over";
  }
  get correct(): number {
    return [...this.results.values()].filter(Boolean).length;
  }

  /** Ra ngã rẽ đầu tiên. */
  start(): RailEvent[] {
    return this.junction || this.isOver ? [] : this.next();
  }

  /** Ngã rẽ kế: câu quay lại đã đến lượt → câu chính → câu quay lại còn sót → vào ga. */
  private next(): RailEvent[] {
    const mainLeft = this.asked < this.total;
    const head = this.retries[0];
    let q: RailQuestion;
    let retry = false;
    if (head && (!mainLeft || this.asked >= head.due)) {
      this.retries.shift();
      q = head.q;
      retry = true;
    } else if (mainLeft) q = this.questions[this.asked++]!;
    else {
      this.phase = "arrive";
      this.wait = ARRIVE_MS;
      return [{ type: "arrive" }];
    }
    const leg = Math.min(LEGS - 1, Math.floor(((this.asked - 1) * LEGS) / this.total));
    const times = q.kind === "c-group" ? TRAVEL_MS.group : TRAVEL_MS.form;
    this.junction = { q, options: branches(q, this.rng), retry, leg, travelMs: times[leg]! * this.speed };
    this.phase = "run";
    this.progress = 0;
    this.selected = null;
    this.boosted = false;
    return [{ type: "junction", junction: this.junction }];
  }

  /** Thời gian trôi `dt` ms (controller không gọi khi tạm dừng). Dừng ở derail: phần `dt` thừa bị bỏ. */
  tick(dt: number): RailEvent[] {
    const ev: RailEvent[] = [];
    let left = dt;
    while (left > 0) {
      if (this.phase === "run" || this.phase === "locked") {
        if (!this.junction) break;
        const goal = this.phase === "run" ? LOCK_AT : 1;
        const rate = (this.boosted ? BOOST : 1) / this.junction.travelMs;
        const need = Math.max(0, (goal - this.progress) / rate);
        if (left < need) {
          this.progress += left * rate;
          break;
        }
        left -= need;
        this.progress = goal;
        ev.push(...(this.phase === "run" ? this.lock() : this.reach()));
      } else if (this.phase === "pass" || this.phase === "arrive") {
        if (left < this.wait) {
          this.wait -= left;
          break;
        }
        left -= this.wait;
        ev.push(...(this.phase === "pass" ? this.next() : this.finish(true)));
      } else break;
    }
    return ev;
  }

  private lock(): RailEvent[] {
    this.phase = "locked";
    return [{ type: "lock", selected: this.selected }];
  }

  /** Tàu tới ghi. */
  private reach(): RailEvent[] {
    const j = this.junction!;
    const ok = this.selected === j.options.correct;
    if (!j.retry) this.results.set(j.q.id, ok);
    if (ok) {
      let points = 0;
      if (!j.retry) {
        this.combo++;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        points = POINTS + COMBO_STEP * Math.min(this.combo - 1, COMBO_MAX);
        this.score += points;
      }
      this.phase = "pass";
      this.wait = PASS_MS;
      return [{ type: "pass", junction: j, points }];
    }
    this.combo = 0;
    this.lives--;
    if (!j.retry) this.retries.push({ q: j.q, due: this.asked + RETRY_AFTER });
    this.phase = "derail";
    return [{ type: "derail", junction: j, selected: this.selected, lives: this.lives }];
  }

  private finish(won: boolean): RailEvent[] {
    this.phase = "over";
    this.won = won;
    return [{ type: "over", won }];
  }

  /** Chọn nhánh; không có tác dụng sau điểm chốt. */
  select(i: Branch): RailEvent[] {
    if (this.phase !== "run" || !this.junction || this.selected === i) return [];
    this.selected = i;
    return [{ type: "switch", selected: i }];
  }

  /** ← / →: chưa chọn thì ← lấy nhánh trái, → lấy nhánh phải. */
  shift(d: -1 | 1): RailEvent[] {
    if (this.selected === null) return this.select(d < 0 ? 0 : 2);
    return this.select(Math.min(2, Math.max(0, this.selected + d)) as Branch);
  }

  /** Chốt sớm: khóa ghi, tàu tăng tốc. Chưa chọn nhánh → bỏ qua. */
  commit(): RailEvent[] {
    if (this.phase !== "run" || !this.junction || this.selected === null) return [];
    this.boosted = true;
    return this.lock();
  }

  /** "Tiếp tục" sau khi trật ray. */
  resume(): RailEvent[] {
    if (this.phase !== "derail") return [];
    return this.lives <= 0 ? this.finish(false) : this.next();
  }

  /** Bỏ dở màn → thua. */
  quit(): RailEvent[] {
    return this.isOver ? [] : this.finish(false);
  }
}

export interface RailSummary {
  total: number;
  correct: number;
  score: number;
  bestCombo: number;
  won: boolean;
  stars: 0 | 1 | 2 | 3;
  /** Câu sai ở lần đầu. */
  missed: RailQuestion[];
}

/** Sao: thua 0 · vào ga 1 · đúng ≥ 80% 2 · đúng hết 3; tốc độ chậm hơn Vừa → tối đa 2. */
export function summarize(s: RailSession): RailSummary {
  const stars = starsOf(!s.won, s.correct, s.total, true);
  return {
    total: s.total,
    correct: s.correct,
    score: s.score,
    bestCombo: s.bestCombo,
    won: s.won,
    stars: Math.min(stars, s.speed > 1 ? SLOW_MAX_STARS : 3) as RailSummary["stars"],
    missed: s.questions.filter((q) => s.results.get(q.id) === false),
  };
}
