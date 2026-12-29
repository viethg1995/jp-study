// Bài từ vựng mở gần nhất → nút "Học tiếp" ở trang chủ. Lưu ở jp:last-lesson dạng "<route>/<bài>",
// vd "vocabulary/12" (Minna) hoặc "vocabulary/n3/3" (N3).
import { KEYS, readString, writeString } from "./storage.ts";

export interface LastLesson {
  href: string; // tương đối với BASE_URL, không có "/" đầu
  book: "minna" | "n3";
  lesson: number;
}

const MINNA_LAST = 50;

/** Giá trị đã lưu → link + sách, số bài (trang tự ghép chữ theo ngôn ngữ); thiếu / hỏng / bài không tồn tại → null. n3Last = số bài N3 hiện có. */
export function parseLastLesson(raw: string | null, n3Last: number): LastLesson | null {
  const m = /^vocabulary\/(n3\/)?([1-9]\d?)$/.exec(raw ?? "");
  if (!m) return null;
  const n3 = m[1] !== undefined;
  const n = Number(m[2]);
  if (n > (n3 ? n3Last : MINNA_LAST)) return null;
  return { href: `${raw}/`, book: n3 ? "n3" : "minna", lesson: n };
}

export const getLastLesson = (n3Last: number): LastLesson | null => parseLastLesson(readString(KEYS.lastLesson), n3Last);
export const setLastLesson = (lesson: string): void => writeString(KEYS.lastLesson, lesson);
