// Sao lưu tiến độ học (plan/sao-luu-tien-do Q1): đóng gói, đọc, gộp. Hàm thuần — đọc/ghi thật do nơi gọi truyền vào
// (lib/storage.ts), nên test không cần trình duyệt. Mã sao chép / link: lib/backup-code.ts.
//   {"app":"lu-jp","v":1,"exportedAt":ISO,"data":{"<key>":"<chuỗi đúng như trong localStorage>"}}
// Nhập = GỘP, không ghi đè; nhập hai lần ra kết quả như một lần (xu lấy số lớn hơn, không cộng).
// Key mới trong KEYS phải khai ở BACKUP hoặc NOT_BACKED_UP — test fail nếu sót.
import { parseFontScale } from "./font-scale.ts";
import { parseProgress as parseRail } from "./game/rail/progress.ts";
import { parseProgress as parseShip } from "./game/ship/progress.ts";
import { parseProgress as parseShop } from "./game/shop/progress.ts";
import { parseLastLesson } from "./last-lesson.ts";
import { parseLearned, serializeLearned } from "./pair-learned.ts";
import { parseStore, prune, WRONG_VERSION, type WrongStat } from "./quiz/wrong.ts";
import { KEYS } from "./storage.ts";
import { parseThemePref } from "./theme.ts";

export const BACKUP_VERSION = 1;
/** Trần kích thước nội dung nhập (ký tự), tính cả sau giải nén. Dữ liệu thật tối đa khoảng 70 nghìn. */
export const MAX_SIZE = 1_000_000;

export interface Backup {
  app: "lu-jp";
  v: typeof BACKUP_VERSION;
  exportedAt: string;
  data: Record<string, string>;
}

/** empty: chưa có gì · not-json: hỏng / thiếu · not-ours: không phải bản của Lu-JP · newer: bản mới hơn trang đang chạy ·
 *  too-big: quá MAX_SIZE · unsupported: mã nén nhưng trình duyệt không giải nén được. */
export type BackupError = "empty" | "not-json" | "not-ours" | "newer" | "too-big" | "unsupported";
export type ParsedBackup = { ok: true; backup: Backup; skipped: number } | { ok: false; error: BackupError };

type Read = (key: string) => string | null;

interface Rule {
  /** Chuỗi dùng được (đúng phiên bản / giá trị hợp lệ); không → không xuất, không nhập. */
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

export const BACKUP: Readonly<Record<string, Rule>> = {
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
  [KEYS.theme]: keepCurrent((raw) => parseThemePref(raw) === raw),
  [KEYS.fontScale]: keepCurrent((raw) => parseFontScale(raw) === raw),
  [KEYS.pitchShow]: keepCurrent(isSwitch),
  [KEYS.audioAuto]: keepCurrent(isSwitch),
};

// Key cố ý không sao lưu: jp:known ở sessionStorage, chỉ sống trong một trang.
export const NOT_BACKED_UP: readonly string[] = [KEYS.known];

const ruleOf = (key: string): Rule | undefined => (Object.hasOwn(BACKUP, key) ? BACKUP[key] : undefined);

export function buildBackup(read: Read, now: Date): Backup {
  const data: Record<string, string> = {};
  for (const [key, rule] of Object.entries(BACKUP)) {
    const raw = read(key);
    if (raw !== null && rule.valid(raw)) data[key] = raw;
  }
  return { app: "lu-jp", v: BACKUP_VERSION, exportedAt: now.toISOString(), data };
}

/** Nội dung file → bản sao lưu. `skipped` = số mục lạ / hỏng bị bỏ. */
export function parseBackup(text: string): ParsedBackup {
  const fail = (error: BackupError): ParsedBackup => ({ ok: false, error });
  if (text.length > MAX_SIZE) return fail("too-big");
  if (text.trim() === "") return fail("empty");
  let d: Partial<Record<keyof Backup, unknown>> | null;
  try {
    d = JSON.parse(text.replace(/^\uFEFF/, "")) as typeof d;
  } catch {
    return fail("not-json");
  }
  if (!d || typeof d !== "object" || d.app !== "lu-jp" || typeof d.v !== "number") return fail("not-ours");
  if (d.v > BACKUP_VERSION) return fail("newer");
  if (d.v !== BACKUP_VERSION || !d.data || typeof d.data !== "object" || Array.isArray(d.data)) return fail("not-ours");

  const data: Record<string, string> = {};
  let skipped = 0;
  for (const [key, raw] of Object.entries(d.data as Record<string, unknown>)) {
    if (typeof raw === "string" && ruleOf(key)?.valid(raw)) data[key] = raw;
    else skipped++;
  }
  const at = typeof d.exportedAt === "string" && !Number.isNaN(Date.parse(d.exportedAt)) ? d.exportedAt : "";
  return { ok: true, backup: { app: "lu-jp", v: BACKUP_VERSION, exportedAt: at, data }, skipped };
}

/** Các key cần ghi (chỉ key thật sự đổi). Gọi lúc người dùng bấm Nhập, không phải lúc xem trước: tab khác có thể vừa ghi. */
export function planImport(backup: Backup, read: Read): [key: string, value: string][] {
  const writes: [string, string][] = [];
  for (const [key, incoming] of Object.entries(backup.data)) {
    const rule = ruleOf(key);
    if (!rule?.valid(incoming)) continue;
    const current = read(key);
    // Máy nhận trống / hỏng: gộp với chính nó để mục hỏng bên trong cũng bị lọc.
    const next = rule.merge(current !== null && rule.valid(current) ? current : incoming, incoming);
    if (next !== current) writes.push([key, next]);
  }
  return writes;
}

export interface StorageIO {
  read: Read;
  /** false = không ghi được (đầy, bị chặn). */
  write(key: string, value: string): boolean;
  remove(key: string): void;
}

/** Ghi tất cả hoặc không gì cả: một key lỗi → trả lại giá trị cũ, trả về false. */
export function applyWrites(writes: readonly (readonly [string, string])[], io: StorageIO): boolean {
  const before = writes.map(([key]) => [key, io.read(key)] as const);
  if (writes.every(([key, value]) => io.write(key, value))) return true;
  // Xóa trước rồi mới ghi lại: bộ nhớ đang đầy thì phải có chỗ cho giá trị cũ.
  for (const [key] of before) io.remove(key);
  for (const [key, value] of before) if (value !== null) io.write(key, value);
  return false;
}

export interface Summary {
  wrong: number;
  stars: { shop: number; ship: number; shipKanji: number; rail: number };
  pairs: number;
  /** "Bài 12" / "N3 · Bài 3"; null = chưa mở bài nào. */
  lastLesson: string | null;
}

/** Tóm tắt để hiện cho người dùng: máy này → `readString`; bản sao lưu → `readerOf(backup)`. */
export function summarize(read: Read): Summary {
  const sum = (p: { stars: Record<string, number> }): number => Object.values(p.stars).reduce((a, b) => a + b, 0);
  return {
    wrong: Object.keys(parseStore(read(KEYS.quizWrong)).items).length,
    stars: {
      shop: sum(parseShop(read(KEYS.gameShop))),
      ship: sum(parseShip(read(KEYS.gameShip))),
      shipKanji: sum(parseShip(read(KEYS.gameShipKanji))),
      rail: sum(parseRail(read(KEYS.gameRail))),
    },
    pairs: parseLearned(read(KEYS.pairsLearned)).size,
    lastLesson: parseLastLesson(read(KEYS.lastLesson), 99)?.label ?? null,
  };
}

export const readerOf =
  (backup: Backup): Read =>
  (key) =>
    Object.hasOwn(backup.data, key) ? backup.data[key]! : null;

/** Có tiến độ học (không tính cài đặt giao diện, âm thanh). */
export const hasProgress = (s: Summary): boolean =>
  s.wrong > 0 || s.pairs > 0 || s.lastLesson !== null || Object.values(s.stars).some((n) => n > 0);
