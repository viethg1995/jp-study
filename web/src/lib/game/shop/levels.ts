// Màn chơi + chế độ của Cửa hàng 数え (plan/cua-hang-dem Q2, Q6). Hàm thuần.
import type { GameData, GameItem } from "./data.ts";

export type ShopModeId = "sell" | "stock" | "counter" | "pay";

export interface ModeDef {
  id: ShopModeId;
  /** Giá trị trên URL ?che-do= */
  slug: string;
  label: string;
  hint: string;
  /** Thời gian kiên nhẫn của khách (ms) ở màn thường. */
  patienceMs: number;
}

export const MODES: ModeDef[] = [
  { id: "sell", slug: "ban-hang", label: "Bán hàng", hint: "Khách gọi món bằng tiếng Nhật → lấy đúng món, đúng số lượng", patienceMs: 30_000 },
  { id: "stock", slug: "kiem-kho", label: "Kiểm kho", hint: "Đếm hàng trên kệ → chọn cách đọc đúng", patienceMs: 20_000 },
  { id: "counter", slug: "tro-so-tu", label: "Chọn trợ số từ", hint: "Nhìn món hàng → chọn trợ số từ để đếm", patienceMs: 15_000 },
  { id: "pay", slug: "thu-ngan", label: "Thu ngân", hint: "Khách hỏi tổng tiền → chọn cách đọc số tiền", patienceMs: 25_000 },
];
export const modeBySlug = (slug: string | null): ModeDef | undefined => MODES.find((m) => m.slug === slug);
export const modeById = (id: ShopModeId): ModeDef => MODES.find((m) => m.id === id)!;

export interface LevelDef {
  id: number;
  label: string;
  note: string;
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
  { id: 1, label: "Màn 1 · Bài 11", note: "つ・枚・台", counters: L11, maxLesson: 11, customers: 8, patienceScale: 1 },
  { id: 2, label: "Màn 2 · Bài 40", note: "+ 本・杯・個", counters: L40, maxLesson: 40, customers: 10, patienceScale: 1 },
  { id: 3, label: "Màn 3 · Ngoài Minna", note: "+ 冊・匹・着・足", counters: ALL, maxLesson: 50, customers: 10, patienceScale: 1 },
  { id: 4, label: "Màn 4 · Tổng hợp", note: "Mọi món, khách vội hơn", counters: ALL, maxLesson: 50, customers: 12, patienceScale: 0.7 },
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
