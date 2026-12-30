// Sinh đơn hàng cho một ca (plan/cua-hang-dem Q2). Hàm thuần, ngẫu nhiên theo seed (lib/quiz/random.ts).
// Cách đọc + đáp án nhiễu lấy từ GameData (counters.json qua lib/counter-quiz.ts) — không tự viết luật đọc mới,
// riêng tổng tiền (Q7) đọc bằng numberKana (lib/counters.ts) + えん, chỉ với bội số của 10.
import { formatNumberJa, numberKana } from "../../counters.ts";
import { type Rng, sample, shuffle } from "../../quiz/random.ts";
import { type GameData, type GameItem, type GameReading, MODEL_PRICE, SHOP_NUMBERS, itemRuby } from "./data.ts";
import type { LevelDef, ShopModeId } from "./levels.ts";

/** Số món trên kệ ở chế độ Bán hàng (gồm món khách gọi). */
export const SHELF_SIZE = 6;
/** Tỉ lệ đơn rơi vào ô biến âm / bất quy tắc. */
export const CHANGED_RATIO = 0.5;

interface Base {
  /** ID câu quiz đếm số (n-ctr:c-hon-6) — ghi vào "Câu hay sai"; null = không có câu tương ứng. */
  quizId: string | null;
  /** Câu khách nói (ruby {漢字|かな}). */
  ja: string;
  vi: string;
}
export interface SellOrder extends Base {
  mode: "sell";
  item: GameItem;
  n: number;
  reading: string;
  /** ID món trên kệ (đã trộn). */
  shelf: string[];
}
export interface ChoiceOrder extends Base {
  mode: "stock" | "counter" | "pay";
  options: string[];
  /** Mọi lựa chọn được tính đúng (cách đọc chính + alt, hoặc trợ số từ chính + also). */
  accepted: string[];
  /** Đáp án hiện khi phản hồi. */
  answer: string;
}
export interface StockOrder extends ChoiceOrder {
  mode: "stock";
  item: GameItem;
  n: number;
}
export interface CounterOrder extends ChoiceOrder {
  mode: "counter";
  item: GameItem;
}
export interface PayLine {
  item: GameItem;
  n: number;
  price: number;
}
export interface PayOrder extends ChoiceOrder {
  mode: "pay";
  lines: PayLine[];
  total: number;
}
export type Order = SellOrder | StockOrder | CounterOrder | PayOrder;

function template(data: GameData, mode: "sell" | "stock" | "pay", rng: Rng): { ja: string; vi: string } {
  const ts = data.templates.filter((t) => t.mode === mode);
  const t = ts[Math.floor(rng() * ts.length)];
  if (!t) throw new Error(`shop: thiếu mẫu câu ${mode}`);
  return t;
}

const fill = (s: string, vars: Record<string, string>): string => s.replace(/\{([a-z]+)\}/g, (m, k: string) => vars[k] ?? m);

/** Hạ chữ cái đầu (nghĩa món "Táo" chèn giữa câu → "táo"); giữ nguyên từ viết tắt ("TV", "CD"). */
const lowerFirst = (s: string): string => (s.length > 1 && s[1] === s[1]!.toLocaleLowerCase("vi") ? s[0]!.toLocaleLowerCase("vi") + s.slice(1) : s);

/** Món + số lượng cho {item} trong câu dịch: ngôn ngữ có số ít / số nhiều dùng `count` (không rõ số lượng → số nhiều). */
const itemPhrase = (i: Pick<GameItem, "meaning" | "count">, n?: number): string => (i.count ? i.count[n === 1 ? 0 : 1] : i.meaning);

/** Ghép câu dịch: {item} nằm giữa câu → chữ thường đầu; đầu câu giữ nguyên (plan/cua-hang-dem-v2 Q7). */
export function fillVi(s: string, vars: Record<string, string>): string {
  return s.replace(/\{([a-z]+)\}/g, (m, k: string, at: number) => {
    const v = vars[k];
    if (v === undefined) return m;
    return k === "item" && at > 0 ? lowerFirst(v) : v;
  });
}

function readingOf(data: GameData, counter: string, n: number): GameReading {
  const r = data.counters[counter]?.readings[String(n)];
  if (!r) throw new Error(`shop: ${counter} thiếu cách đọc ${n}`);
  return r;
}

/**
 * Chọn (món, số) cho `count` đơn: khoảng CHANGED_RATIO đơn rơi vào ô "cần nhớ", không lặp cặp (món, số),
 * hai đơn liền nhau khác món khi có thể.
 */
function pickPairs(data: GameData, items: readonly GameItem[], count: number, rng: Rng): { item: GameItem; n: number }[] {
  const all = items.flatMap((item) => SHOP_NUMBERS.map((n) => ({ item, n, changed: readingOf(data, item.counter, n).changed })));
  const changed = shuffle(all.filter((p) => p.changed), rng);
  const plain = shuffle(all.filter((p) => !p.changed), rng);
  const out: { item: GameItem; n: number }[] = [];
  for (let i = 0; i < count && (changed.length || plain.length); i++) {
    const wantChanged = rng() < CHANGED_RATIO;
    const pool = (wantChanged && changed.length) || !plain.length ? changed : plain;
    const prev = out.at(-1)?.item.id;
    let idx = pool.findIndex((p) => p.item.id !== prev);
    if (idx < 0) idx = 0;
    const [p] = pool.splice(idx, 1);
    out.push({ item: p!.item, n: p!.n });
  }
  return out;
}

function sellOrder(data: GameData, items: readonly GameItem[], item: GameItem, n: number, rng: Rng): SellOrder {
  const reading = readingOf(data, item.counter, n).kana;
  const t = template(data, "sell", rng);
  const others = sample(items.filter((i) => i.id !== item.id), SHELF_SIZE - 1, rng);
  return {
    mode: "sell",
    item,
    n,
    reading,
    shelf: shuffle([item, ...others], rng).map((i) => i.id),
    quizId: `n-ctr:${item.counter}-${n}`,
    ja: fill(t.ja, { item: itemRuby(item), count: reading }),
    vi: fillVi(t.vi, { item: itemPhrase(item, n), n: String(n) }),
  };
}

function stockOrder(data: GameData, item: GameItem, n: number, rng: Rng): StockOrder {
  const r = readingOf(data, item.counter, n);
  const t = template(data, "stock", rng);
  const c = data.counters[item.counter]!;
  // nhiễu: lấy ngẫu nhiên 3 trong 5 mục gần đúng nhất
  const wrong = sample(r.pool.slice(0, 5), 3, rng);
  return {
    mode: "stock",
    item,
    n,
    options: shuffle([r.kana, ...wrong], rng),
    accepted: [r.kana, ...r.alt],
    answer: r.alt.length ? `${r.kana} (${r.alt.join(", ")})` : r.kana,
    quizId: `n-ctr:${item.counter}-${n}`,
    ja: fill(t.ja, { item: itemRuby(item), question: c.question }),
    vi: fillVi(t.vi, { item: itemPhrase(item) }),
  };
}

function counterOrder(data: GameData, level: LevelDef, item: GameItem, rng: Rng): CounterOrder {
  const valid = [item.counter, ...item.also];
  const others = (ids: readonly string[]): string[] => ids.filter((id) => !valid.includes(id) && data.counters[id]);
  // ưu tiên nhiễu trong màn, thiếu thì lấy trợ số từ khác của cửa hàng
  const inLevel = shuffle(others(level.counters), rng);
  const rest = shuffle(others(Object.keys(data.counters)).filter((id) => !inLevel.includes(id)), rng);
  const wrong = [...inLevel, ...rest].slice(0, 3);
  const c = data.counters[item.counter]!;
  return {
    mode: "counter",
    item,
    options: shuffle([item.counter, ...wrong], rng),
    accepted: valid,
    answer: `～${c.char} (${c.kana})`,
    quizId: null,
    ja: `${itemRuby(item)}は？`,
    vi: fillVi(data.askCounter, { item: itemPhrase(item) }),
  };
}

// Lỗi đọc tiền hay gặp: bỏ biến âm hàng trăm / nghìn (chỉ đổi phần sai chắc chắn, không sinh dạng có thể đúng)
const MONEY_SLIPS: [string, string[]][] = [
  ["さんびゃく", ["さんひゃく", "さんぴゃく"]],
  ["ろっぴゃく", ["ろくひゃく", "ろっひゃく"]],
  ["はっぴゃく", ["はちひゃく", "はっひゃく"]],
  ["さんぜん", ["さんせん"]],
  ["はっせん", ["はちせん"]],
];

/** Cách đọc số tiền (bội số của 10): 1,380 → せんさんびゃくはちじゅうえん. */
export function yenKana(total: number): string {
  if (total <= 0 || total % 10 !== 0) throw new Error(`shop: tổng tiền phải là bội số dương của 10: ${total}`);
  return `${numberKana(total)}えん`;
}

/** 3 đáp án nhiễu cho tổng tiền: lỗi biến âm trước, thiếu thì cách đọc của số tiền gần đó. */
export function yenDistractors(total: number, rng: Rng): string[] {
  const answer = yenKana(total);
  const out = new Set<string>();
  for (const [ok, slips] of MONEY_SLIPS) if (answer.includes(ok)) for (const s of slips) out.add(answer.replace(ok, s));
  const slips = shuffle([...out], rng).slice(0, 2);
  const near = shuffle([10, 20, 100, 200, 1000].flatMap((d) => [total + d, total - d]).filter((x) => x > 0), rng).map(yenKana);
  const res: string[] = [];
  for (const s of [...slips, ...near]) if (s !== answer && !res.includes(s) && res.length < 3) res.push(s);
  return res;
}

function payOrder(data: GameData, items: readonly GameItem[], rng: Rng): PayOrder {
  const priced = items.filter((i) => MODEL_PRICE[i.model] !== null);
  const pool = priced.length ? priced : data.items.filter((i) => MODEL_PRICE[i.model] !== null);
  const picked = sample(pool, rng() < 0.5 ? 1 : 2, rng);
  const lines = picked.map((item) => ({ item, n: 1 + Math.floor(rng() * 5), price: MODEL_PRICE[item.model]! }));
  const total = lines.reduce((s, l) => s + l.n * l.price, 0);
  const t = template(data, "pay", rng);
  const answer = yenKana(total);
  return {
    mode: "pay",
    lines,
    total,
    options: shuffle([answer, ...yenDistractors(total, rng)], rng),
    accepted: [answer],
    answer: `${formatNumberJa(total)}円 = ${answer}`,
    quizId: null,
    ja: t.ja,
    vi: t.vi,
  };
}

/** Đơn hàng của một ca. Màn không đủ món → ít đơn hơn `level.customers` (không lặp đề). */
export function generateOrders(data: GameData, level: LevelDef, mode: ShopModeId, items: readonly GameItem[], rng: Rng): Order[] {
  const count = level.customers;
  if (mode === "pay") return Array.from({ length: count }, () => payOrder(data, items, rng));
  if (mode === "counter") {
    // mỗi món tối đa một lần; ưu tiên món có trợ số từ khác nhau xen kẽ
    return sample(items, count, rng).map((item) => counterOrder(data, level, item, rng));
  }
  return pickPairs(data, items, count, rng).map(({ item, n }) =>
    mode === "sell" ? sellOrder(data, items, item, n, rng) : stockOrder(data, item, n, rng),
  );
}
