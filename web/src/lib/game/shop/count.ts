// Đếm to khi bỏ hàng vào giỏ (plan/cua-hang-dem-v2 Q3). Hàm thuần: cách đọc lấy từ GameData (counters.json),
// không viết luật đọc mới.
import type { GameData, GameItem } from "./data.ts";
import type { LevelDef } from "./levels.ts";

/** Màn cao nhất còn đếm to lúc đang chơi (D2): màn khó hơn đếm to sẽ biến đề nghe thành "bấm tới khi nghe giống". */
export const COUNT_ALOUD_MAX_LEVEL = 2;

/** Cách đọc (kana) của `n` món `item` theo trợ số từ của món; ngoài 1–10 → lỗi. */
export function countLabel(data: GameData, item: GameItem, n: number): string {
  const r = data.counters[item.counter]?.readings[String(n)];
  if (!r) throw new Error(`shop: ${item.counter} thiếu cách đọc ${n}`);
  return r.kana;
}

/** Chuỗi đếm 1 → n (いっぽん、にほん、さんぼん) — đọc lại sau khi giao. */
export function countSequence(data: GameData, item: GameItem, n: number): string[] {
  return Array.from({ length: n }, (_, i) => countLabel(data, item, i + 1));
}

/** Có đếm to ngay khi bỏ vào giỏ không: chỉ màn dễ và không bật "Chỉ nghe". */
export const countWhilePlaying = (level: LevelDef, listenOnly: boolean): boolean => level.id <= COUNT_ALOUD_MAX_LEVEL && !listenOnly;
