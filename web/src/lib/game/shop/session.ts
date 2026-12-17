// Máy trạng thái một ca làm (plan/cua-hang-dem Q2). Hàm thuần: thời gian truyền vào qua tick(ms),
// không gọi Date.now() / setTimeout → test được. Giao diện DOM và cảnh 3D cùng gọi các hàm ở đây.
import { starsOf } from "../common/env.ts";
import type { Order } from "./orders.ts";

export const START_LIVES = 3;
/** Mỗi món trong giỏ tối đa bấy nhiêu cái (số đếm của game 1–10). */
export const MAX_PER_ITEM = 10;
export const BASE_COINS = 10;
export const COMBO_STEP = 5;
export const MAX_COMBO_BONUS = 4;
/** Combo từ mức này trở lên = giờ cao điểm: xu cơ bản ×2 tới khi sai (plan/cua-hang-dem-v2 Q5). Không ảnh hưởng sao. */
export const RUSH_COMBO = 5;

export type Phase = "serving" | "feedback" | "over";

export interface OrderResult {
  index: number;
  ok: boolean;
  timeout: boolean;
  quizId: string | null;
  /** Người chơi trả lời gì (lựa chọn / mô tả giỏ hàng); null khi hết giờ. */
  given: string | null;
  coins: number;
  /** Đơn đúng trong giờ cao điểm (xu cơ bản ×2). */
  rush: boolean;
}

export interface SessionOptions {
  lives?: number;
  /** null = không giới hạn thời gian. */
  patienceMs: number | null;
}

export class ShopSession {
  readonly orders: readonly Order[];
  readonly patienceMs: number | null;
  phase: Phase = "serving";
  index = 0;
  lives: number;
  combo = 0;
  bestCombo = 0;
  coins = 0;
  remainingMs: number;
  readonly results: OrderResult[] = [];
  /** Giỏ hàng (chế độ Bán hàng): id món → số lượng. */
  readonly basket = new Map<string, number>();

  constructor(orders: readonly Order[], opts: SessionOptions) {
    if (orders.length === 0) throw new Error("shop: ca làm không có đơn hàng");
    this.orders = orders;
    this.patienceMs = opts.patienceMs;
    this.lives = opts.lives ?? START_LIVES;
    this.remainingMs = opts.patienceMs ?? Number.POSITIVE_INFINITY;
  }

  get current(): Order {
    return this.orders[this.index]!;
  }

  /** Getter (không thu hẹp kiểu như so sánh `phase`) — dùng ngay sau next(). */
  get isOver(): boolean {
    return this.phase === "over";
  }

  /** Đang giờ cao điểm (combo ≥ RUSH_COMBO). */
  get isRush(): boolean {
    return this.combo >= RUSH_COMBO;
  }

  get lastResult(): OrderResult | undefined {
    return this.results.at(-1);
  }

  get correct(): number {
    return this.results.filter((r) => r.ok).length;
  }

  basketTotal(): number {
    let n = 0;
    for (const v of this.basket.values()) n += v;
    return n;
  }

  /** Bỏ một món vào giỏ; false khi không nhận (sai pha, sai chế độ, giỏ đã đủ 10 món này). */
  add(itemId: string): boolean {
    if (this.phase !== "serving" || this.current.mode !== "sell") return false;
    if (!this.current.shelf.includes(itemId)) return false;
    const n = this.basket.get(itemId) ?? 0;
    if (n >= MAX_PER_ITEM) return false;
    this.basket.set(itemId, n + 1);
    return true;
  }

  /** Lấy một món ra khỏi giỏ. */
  remove(itemId: string): boolean {
    if (this.phase !== "serving") return false;
    const n = this.basket.get(itemId) ?? 0;
    if (n <= 0) return false;
    if (n === 1) this.basket.delete(itemId);
    else this.basket.set(itemId, n - 1);
    return true;
  }

  clearBasket(): void {
    if (this.phase === "serving") this.basket.clear();
  }

  /** Giao hàng (Bán hàng): đúng khi giỏ chỉ có món khách gọi với đúng số lượng. */
  submit(): OrderResult | null {
    const o = this.current;
    if (this.phase !== "serving" || o.mode !== "sell" || this.basketTotal() === 0) return null;
    const ok = this.basket.size === 1 && this.basket.get(o.item.id) === o.n;
    const given = [...this.basket].map(([id, n]) => `${id}×${n}`).join(", ");
    return this.finish(ok, false, given);
  }

  /** Chọn đáp án (Kiểm kho, Chọn trợ số từ, Thu ngân). */
  choose(option: string): OrderResult | null {
    const o = this.current;
    if (this.phase !== "serving" || o.mode === "sell" || !o.options.includes(option)) return null;
    return this.finish(o.accepted.includes(option), false, option);
  }

  /** Trôi thời gian; hết kiên nhẫn → tính sai (mất một mạng). */
  tick(ms: number): OrderResult | null {
    if (this.phase !== "serving" || this.patienceMs === null) return null;
    this.remainingMs = Math.max(0, this.remainingMs - ms);
    return this.remainingMs === 0 ? this.finish(false, true, null) : null;
  }

  /** Sang khách kế; hết đơn hoặc hết mạng → over. */
  next(): void {
    if (this.phase !== "feedback") return;
    if (this.lives <= 0 || this.index + 1 >= this.orders.length) {
      this.phase = "over";
      return;
    }
    this.index += 1;
    this.basket.clear();
    this.remainingMs = this.patienceMs ?? Number.POSITIVE_INFINITY;
    this.phase = "serving";
  }

  /** Kết thúc ca sớm (nút Dừng): các đơn chưa phục vụ không tính. */
  quit(): void {
    this.phase = "over";
  }

  private finish(ok: boolean, timeout: boolean, given: string | null): OrderResult {
    let coins = 0;
    let rush = false;
    if (ok) {
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      rush = this.isRush;
      const timeBonus = this.patienceMs === null ? 0 : Math.floor(this.remainingMs / 1000);
      coins = BASE_COINS * (rush ? 2 : 1) + Math.min(this.combo - 1, MAX_COMBO_BONUS) * COMBO_STEP + timeBonus;
      this.coins += coins;
    } else {
      this.combo = 0;
      this.lives -= 1;
    }
    const r: OrderResult = { index: this.index, ok, timeout, quizId: this.current.quizId, given, coins, rush };
    this.results.push(r);
    this.phase = "feedback";
    return r;
  }
}

export interface Summary {
  served: number;
  total: number;
  correct: number;
  timeouts: number;
  coins: number;
  bestCombo: number;
  /** Ca kết thúc vì hết mạng hoặc người chơi dừng. */
  failed: boolean;
  stars: 0 | 1 | 2 | 3;
}

/** Sao cuối ca: 0 = chưa xong ca · 1 = xong ca · 2 = đúng ≥ 80% · 3 = đúng hết, không hết giờ lần nào. */
export function summarize(s: ShopSession): Summary {
  const served = s.results.length;
  const total = s.orders.length;
  const timeouts = s.results.filter((r) => r.timeout).length;
  const failed = s.lives <= 0 || served < total;
  const correct = s.correct;
  const stars = starsOf(failed, correct, total, timeouts === 0);
  return { served, total, correct, timeouts, coins: s.coins, bestCombo: s.bestCombo, failed, stars };
}
