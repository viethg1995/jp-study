// Dữ liệu đồng bộ (plan/tai-khoan Q4): key nào, đóng gói, đọc, gộp, thay thế. Hàm thuần, đọc/ghi thật do nơi gọi truyền vào.
// Gói: {"v":1,"data":{"<key>":"<chuỗi đúng như trong localStorage>"}}, nén ở sync/code.ts.
// Key mới trong KEYS phải khai ở SYNCED hoặc NOT_SYNCED; thêm key hoặc đổi dạng dữ liệu ở SYNCED → tăng SYNC_SCHEMA
// (test giữ danh sách key của từng số). ĐÃ PHÁT HÀNH bản tăng số thì không quay lui về bản web trước đó.
import { parseProgress as parseRail } from "../game/rail/progress.ts";
import { parseProgress as parseShip } from "../game/ship/progress.ts";
import { parseProgress as parseShop } from "../game/shop/progress.ts";
import { parseLastLesson } from "../last-lesson.ts";
import { parseLearned, serializeLearned } from "../pair-learned.ts";
import { parseStore, prune, WRONG_VERSION, type WrongStat } from "../quiz/wrong.ts";
import { KEYS } from "../storage.ts";

export const SYNC_SCHEMA = 1;
/** Trần sau giải nén (ký tự). Dữ liệu thật tối đa khoảng 70 nghìn. */
export const MAX_SIZE = 1_000_000;

/** key → chuỗi đúng như đã lưu trên máy. */
export type Data = Readonly<Record<string, string>>;
export type Read = (key: string) => string | null;

interface Rule {
  /** Chuỗi dùng được (đúng phiên bản / giá trị hợp lệ); không → không gửi, không nhận. */
  valid(raw: string): boolean;
  /** Gộp hai chuỗi đều hợp lệ. */
  merge(current: string, incoming: string): string;
}

/** Mọi dữ liệu JSON của site hiện ở phiên bản 1. */
function isV1(raw: string): boolean {
  try {
    return (JSON.parse(raw) as { v?: unknown } | null)?.v === 1;
  } catch {
    return false;
  }
}

function maxMap(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

/** Cài đặt một giá trị: máy nhận đã có thì giữ nguyên. */
const keepCurrent = (valid: Rule["valid"]): Rule => ({ valid, merge: (current) => current });

/** Game: sao / điểm lấy cao hơn, "Mở tất cả" bên nào bật thì bật; cài đặt (âm thanh, tốc độ, tàu…) giữ của máy nhận. */
function game<T extends { stars: Record<string, number>; best: Record<string, number>; unlockAll: boolean }>(
  parse: (raw: string) => T,
  extra: (current: T, incoming: T) => Partial<T> = () => ({}),
): Rule {
  return {
    valid: isV1,
    merge(current, incoming) {
      const a = parse(current);
      const b = parse(incoming);
      return JSON.stringify({
        ...a,
        stars: maxMap(a.stars, b.stars),
        best: maxMap(a.best, b.best),
        unlockAll: a.unlockAll || b.unlockAll,
        ...extra(a, b),
      });
    },
  };
}

/** Câu hay sai: theo từng câu, giữ bản cập nhật sau; cùng lúc → bản sai nhiều hơn. */
const wrongRule: Rule = {
  valid: isV1,
  merge(current, incoming) {
    const items = { ...parseStore(current).items };
    const newer = (x: WrongStat, y: WrongStat | undefined) => !y || x.t > y.t || (x.t === y.t && x.w > y.w);
    for (const [id, st] of Object.entries(parseStore(incoming).items)) if (newer(st, items[id])) items[id] = st;
    return JSON.stringify({ v: WRONG_VERSION, items: prune(items) });
  },
};

const isSwitch = (raw: string): boolean => raw === "0" || raw === "1";

export const SYNCED: Readonly<Record<string, Rule>> = {
  [KEYS.quizWrong]: wrongRule,
  [KEYS.gameShop]: game(parseShop, (a, b) => ({ coins: Math.max(a.coins, b.coins) })),
  [KEYS.gameShip]: game(parseShip),
  [KEYS.gameShipKanji]: game(parseShip),
  [KEYS.gameRail]: game(parseRail),
  [KEYS.pairsLearned]: {
    valid: isV1,
    merge: (current, incoming) => serializeLearned(new Set([...parseLearned(current), ...parseLearned(incoming)])),
  },
  // Số bài N3 do trang chủ kiểm khi đọc; ở đây chỉ cần đúng dạng.
  [KEYS.lastLesson]: keepCurrent((raw) => parseLastLesson(raw, 99) !== null),
  [KEYS.pitchShow]: keepCurrent(isSwitch),
  [KEYS.audioAuto]: keepCurrent(isSwitch),
};

/** Cố ý không đồng bộ: đăng nhập và trạng thái đồng bộ của máy, giao diện và cỡ chữ (tùy từng máy), từ đã thuộc của trang đang mở, dòng mời đã đóng. */
export const NOT_SYNCED: readonly string[] = [KEYS.auth, KEYS.sync, KEYS.theme, KEYS.fontScale, KEYS.known, KEYS.inviteClosed];

const ruleOf = (key: string): Rule | undefined => (Object.hasOwn(SYNCED, key) ? SYNCED[key] : undefined);
export const isSynced = (key: string): boolean => ruleOf(key) !== undefined;

/** Tiến độ đang có trên máy, thứ tự key cố định; mục hỏng bị bỏ. */
export function snapshot(read: Read): Data {
  const data: Record<string, string> = {};
  for (const [key, rule] of Object.entries(SYNCED)) {
    const raw = read(key);
    if (raw !== null && rule.valid(raw)) data[key] = raw;
  }
  return data;
}

/** Dấu vân tay 53 bit (cyrb53): khác với lần đồng bộ cuối = có thay đổi chưa gửi. */
export function fingerprint(data: Data): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  const s = JSON.stringify(Object.keys(SYNCED).map((k) => data[k] ?? null));
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export const packText = (data: Data): string => JSON.stringify({ v: 1, data });

/** Nội dung gói → dữ liệu; mục lạ / hỏng bị bỏ. Không phải gói của Lu-JP → null, KHÔNG phải dữ liệu rỗng. */
export function parsePack(text: string): Data | null {
  let d: { v?: unknown; data?: unknown } | null;
  try {
    d = JSON.parse(text) as typeof d;
  } catch {
    return null;
  }
  if (!d || typeof d !== "object" || d.v !== 1 || !d.data || typeof d.data !== "object" || Array.isArray(d.data)) return null;
  const given = d.data as Record<string, unknown>;
  return snapshot((key) => (Object.hasOwn(given, key) && typeof given[key] === "string" ? (given[key] as string) : null));
}

/** Việc cần ghi vào máy; null = xóa key. */
export type Writes = readonly (readonly [key: string, value: string | null])[];

/** Gộp: giữ phần tốt của cả hai bên. */
export function planMerge(incoming: Data, read: Read): Writes {
  const mine = snapshot(read);
  return Object.entries(incoming).flatMap(([key, raw]) => {
    // Máy chưa có: gộp với chính nó để mục hỏng bên trong cũng bị lọc
    const next = ruleOf(key)!.merge(mine[key] ?? raw, raw);
    return next === read(key) ? [] : [[key, next] as const];
  });
}

/** Thay: máy đúng bằng bản nhận về, key mà bản đó không có thì xóa. */
export const planReplace = (incoming: Data, read: Read): Writes =>
  Object.keys(SYNCED).flatMap((key) => ((incoming[key] ?? null) === read(key) ? [] : [[key, incoming[key] ?? null] as const]));

export interface StorageIO {
  read: Read;
  /** false = không ghi được (đầy, bị chặn). */
  write(key: string, value: string): boolean;
  remove(key: string): void;
}

/** Ghi tất cả hoặc không gì cả: một key lỗi → trả lại giá trị cũ, trả về false. */
export function applyWrites(writes: Writes, io: StorageIO): boolean {
  const before = writes.map(([key]) => [key, io.read(key)] as const);
  // Xóa trước để có thêm chỗ cho phần ghi
  for (const [key, value] of writes) if (value === null) io.remove(key);
  if (writes.every(([key, value]) => value === null || io.write(key, value))) return true;
  for (const [key] of before) io.remove(key);
  for (const [key, value] of before) if (value !== null) io.write(key, value);
  return false;
}

export interface Summary {
  wrong: number;
  stars: number;
  pairs: number;
}

export function summarize(read: Read): Summary {
  const sum = (p: { stars: Record<string, number> }): number => Object.values(p.stars).reduce((a, b) => a + b, 0);
  return {
    wrong: Object.keys(parseStore(read(KEYS.quizWrong)).items).length,
    stars: sum(parseShop(read(KEYS.gameShop))) + sum(parseShip(read(KEYS.gameShip))) + sum(parseShip(read(KEYS.gameShipKanji))) + sum(parseRail(read(KEYS.gameRail))),
    pairs: parseLearned(read(KEYS.pairsLearned)).size,
  };
}

/** Có thứ đáng hỏi trước khi thay. Bài mở gần nhất và cài đặt không tính: ai vào trang cũng có. */
export const hasProgress = (s: Summary): boolean => s.wrong > 0 || s.pairs > 0 || s.stars > 0;
