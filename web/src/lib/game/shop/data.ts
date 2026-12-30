// Game Cửa hàng 数え (plan/cua-hang-dem): dữ liệu gọn cho trình duyệt — sinh lúc build từ data/game/shop.json
// + data/counters.json, nhúng vào trang dạng JSON. Hàm thuần, chỉ `import type` từ schema.
import { distractors } from "../../counter-quiz.ts";
import { counterSlug, isChanged } from "../../counters.ts";
import type { Counter, ShopFile, ShopModel } from "../../schemas.ts";

/** Số đếm của game (plan D4). */
export const SHOP_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export interface GameReading {
  kana: string;
  alt: string[];
  /** Đáp án nhiễu (lib/counter-quiz.ts), gần đúng nhất trước — đã loại kana + alt. */
  pool: string[];
  /** Biến âm / bất quy tắc — ô "cần nhớ", được ưu tiên khi ra đề. */
  changed: boolean;
}

export interface GameCounter {
  id: string;
  char: string;
  kana: string;
  name: string;
  /** Từ để hỏi số lượng: なんぼん, いくつ… */
  question: string;
  /** Đường dẫn trang trợ số từ (không có "/" đầu). */
  href: string;
  /** Khóa là số 1–10. */
  readings: Record<string, GameReading>;
}

export interface GameItem {
  id: string;
  kana: string;
  kanji: string | null;
  display: "kanji" | "kana";
  meaning: string;
  /** Tên món khi đếm trong câu [số ít, số nhiều] ("cup of coffee", "cups of coffee"); null = dùng `meaning` (tiếng Việt). */
  count: readonly [string, string] | null;
  lesson: number;
  counter: string;
  also: string[];
  model: ShopModel;
}

export interface GameTemplate {
  id: string;
  mode: "sell" | "stock" | "pay";
  ja: string;
  vi: string;
}

export interface GameData {
  items: GameItem[];
  counters: Record<string, GameCounter>;
  templates: GameTemplate[];
  /** Câu hỏi quầy Chọn trợ số từ theo ngôn ngữ trang, có {item}. */
  askCounter: string;
}

/** Phần theo ngôn ngữ của trang: câu hỏi trợ số từ + tên món khi đếm (khóa = id món; tiếng Việt không có). */
export interface ShopWords {
  askCounter: string;
  counts: ReadonlyMap<string, readonly [string, string]>;
}

/** Dựng dữ liệu game; thiếu trợ số từ hoặc thiếu cách đọc 1–10 → lỗi build (pipeline đã kiểm, đây là chốt chặn cuối). */
export function buildGameData(shop: ShopFile, counters: readonly Counter[], words: ShopWords): GameData {
  const byId = new Map(counters.map((c) => [c.id, c]));
  const used = new Set(shop.items.flatMap((i) => [i.counter, ...i.also]));
  const out: Record<string, GameCounter> = {};
  for (const id of [...used].sort()) {
    const c = byId.get(id);
    if (!c) throw new Error(`shop: không có trợ số từ ${id} trong counters.json`);
    const readings: Record<string, GameReading> = {};
    for (const n of SHOP_NUMBERS) {
      const r = c.readings.find((x) => x.n === n);
      if (!r) throw new Error(`shop: ${id} thiếu cách đọc ${n}`);
      readings[String(n)] = { kana: r.kana, alt: r.alt, pool: distractors(c, r), changed: isChanged(c, r) };
    }
    out[id] = { id, char: c.char, kana: c.kana, name: c.name_vi, question: c.question.kana, href: `dem-so/${counterSlug(c)}/`, readings };
  }
  return {
    items: shop.items.map((i) => ({
      id: i.id,
      kana: i.kana,
      kanji: i.kanji,
      display: i.display,
      meaning: i.meaning_vi,
      count: words.counts.get(i.id) ?? null,
      lesson: i.vocab_lesson,
      counter: i.counter,
      also: i.also,
      model: i.model,
    })),
    counters: out,
    templates: shop.templates.map((t) => ({ id: t.id, mode: t.mode, ja: t.ja, vi: t.vi })),
    askCounter: words.askCounter,
  };
}

/** Tên món dạng ruby như giáo trình: viết chữ Hán → {林檎|りんご}, viết kana → りんご. */
export const itemRuby = (i: Pick<GameItem, "kana" | "kanji" | "display">): string =>
  i.display === "kanji" && i.kanji ? `{${i.kanji}|${i.kana}}` : i.kana;

/** Biểu tượng emoji cho giao diện 2D (mẫu 3D dựng ở models.ts). */
export const MODEL_EMOJI: Record<ShopModel, string> = {
  apple: "🍎", mandarin: "🍊", egg: "🥚", cake: "🍰", eraser: "🧽", box: "📦", ball: "⚽",
  pencil: "✏️", pen: "🖊️", umbrella: "☂️", bottle: "🍺", necktie: "👔", trousers: "👖",
  stamp: "🏷️", ticket: "🎫", photo: "🖼️", postcard: "✉️", shirt: "👕", handkerchief: "🧣",
  car: "🚗", bicycle: "🚲", tv: "📺", laptop: "💻", fridge: "🧊",
  coffee: "☕", tea: "🍵", juice: "🧃",
  book: "📕", dictionary: "📘", magazine: "📰", notebook: "📓",
  dog: "🐕", cat: "🐈", fish: "🐟",
  jacket: "🧥", sweater: "🧶", suit: "🤵", shoes: "👟", socks: "🧦",
};

/**
 * Giá giả lập của game cho quầy thu ngân (Q7) — chỉ là số để luyện đọc tiền, không phải dữ liệu tiếng Nhật.
 * Bội số của 10 (cách đọc tổng tiền ghép đều đặn, không vướng 4円 よえん…); null = không bán ở quầy (xe, tivi, thú cưng).
 */
export const MODEL_PRICE: Record<ShopModel, number | null> = {
  apple: 120, mandarin: 80, egg: 30, cake: 350, eraser: 100, box: 200, ball: 980,
  pencil: 60, pen: 150, umbrella: 800, bottle: 300, necktie: 2500, trousers: 3900,
  stamp: 110, ticket: 230, photo: 40, postcard: 70, shirt: 2800, handkerchief: 600,
  car: null, bicycle: null, tv: null, laptop: null, fridge: null,
  coffee: 380, tea: 150, juice: 130,
  book: 1200, dictionary: 3600, magazine: 650, notebook: 180,
  dog: null, cat: null, fish: 400,
  jacket: 6800, sweater: 4500, suit: 29800, shoes: 7800, socks: 500,
};
