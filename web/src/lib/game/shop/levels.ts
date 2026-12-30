// Màn chơi + chế độ của Cửa hàng 数え (plan/cua-hang-dem Q2, Q6). Hàm thuần.
import type { GameData, GameItem } from "./data.ts";

export type ShopModeId = "sell" | "stock" | "counter" | "pay";

/** Tên, gợi ý của chế độ và màn: từ điển i18n, `game.shop.modes` / `.levels`. */
export interface ModeDef {
  id: ShopModeId;
  /** Giá trị trên URL ?che-do= */
  slug: string;
  /** Thời gian kiên nhẫn của khách (ms) ở màn thường. */
  patienceMs: number;
}

export const MODES: ModeDef[] = [
  { id: "sell", slug: "ban-hang", patienceMs: 30_000 },
  { id: "stock", slug: "kiem-kho", patienceMs: 20_000 },
  { id: "counter", slug: "tro-so-tu", patienceMs: 15_000 },
  { id: "pay", slug: "thu-ngan", patienceMs: 25_000 },
];
export const modeBySlug = (slug: string | null): ModeDef | undefined => MODES.find((m) => m.slug === slug);
export const modeById = (id: ShopModeId): ModeDef => MODES.find((m) => m.id === id)!;

export type LevelId = 1 | 2 | 3 | 4;
export interface LevelDef {
  id: LevelId;
  /** Trợ số từ của màn (đơn hàng chỉ dùng các trợ số từ này). */
  counters: string[];
  /** Chỉ món có từ vựng thuộc bài ≤ số này. */
  maxLesson: number;
  customers: number;
  /** Nhân thời gian kiên nhẫn (màn khó: khách vội hơn). */
  patienceScale: number;
}

const L11 = ["c-tsu", "c-mai", "c-dai"];
const L40 = [...L11, "c-hon", "c-hai", "c-ko"];
const ALL = [...L40, "c-satsu", "c-hiki", "c-chaku", "c-soku"];

// つ / 枚 / 台 học ở bài 11, 本 / 杯 / 個 ở bài 40 (Minna); 冊 / 匹 / 着 / 足 ngoài danh sách từ Minna.
export const LEVELS: LevelDef[] = [
  { id: 1, counters: L11, maxLesson: 11, customers: 8, patienceScale: 1 },
  { id: 2, counters: L40, maxLesson: 40, customers: 10, patienceScale: 1 },
  { id: 3, counters: ALL, maxLesson: 50, customers: 10, patienceScale: 1 },
  { id: 4, counters: ALL, maxLesson: 50, customers: 12, patienceScale: 0.7 },
];
export const levelById = (id: number): LevelDef | undefined => LEVELS.find((l) => l.id === id);

/** Món của màn: trợ số từ chính thuộc màn và từ vựng đã học tới bài của màn. */
export function levelItems(data: GameData, level: LevelDef): GameItem[] {
  return data.items.filter((i) => level.counters.includes(i.counter) && i.lesson <= level.maxLesson);
}

/** Màn đầu tiên có trợ số từ này (link "Luyện trong cửa hàng" ở trang trợ số từ); không có → undefined. */
export function firstLevelOf(counterId: string): LevelDef | undefined {
  return LEVELS.find((l) => l.counters.includes(counterId));
}
