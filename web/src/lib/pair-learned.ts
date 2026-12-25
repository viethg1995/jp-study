// Cặp từ đã nhớ (nút "Đã nhớ" ở /vocabulary/cap-tu/): jp:pairs:learned = {"v":1,"items":["wp-shimaru-shimeru",…]}.
// Lưu lâu dài (localStorage) vì là tiến độ học; id cặp cố định nên không cần migration.
import { KEYS, readString, writeString } from "./storage.ts";

/** JSON hỏng / sai phiên bản → rỗng. */
export function parseLearned(raw: string | null): Set<string> {
  try {
    const d = JSON.parse(raw ?? "null") as { v?: unknown; items?: unknown } | null;
    if (d?.v !== 1 || !Array.isArray(d.items)) return new Set();
    return new Set(d.items.filter((x): x is string => typeof x === "string" && x.startsWith("wp-")));
  } catch {
    return new Set();
  }
}

export const serializeLearned = (ids: ReadonlySet<string>): string => JSON.stringify({ v: 1, items: [...ids].sort() });

export const getLearned = (): Set<string> => parseLearned(readString(KEYS.pairsLearned));

/** Đọc lại trước khi ghi → hai tab cùng mở không xóa dấu của nhau. */
export function setLearned(id: string, on: boolean): void {
  const ids = getLearned();
  if (on) ids.add(id);
  else ids.delete(id);
  writeString(KEYS.pairsLearned, serializeLearned(ids));
}
