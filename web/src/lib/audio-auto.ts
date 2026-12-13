// "Tự đọc khi sang thẻ" ở flashcard từ vựng (plan/audio-tu-vung Q4): ghi nhớ bằng jp:audio:auto qua storage.ts.
import { KEYS, readString, writeString } from "./storage.ts";

/** Giá trị lưu → bật/tắt; thiếu / lạ → tắt (mặc định). */
export function parseAutoplay(v: string | null | undefined): boolean {
  return v === "1";
}

export function getAutoplay(): boolean {
  return parseAutoplay(readString(KEYS.audioAuto));
}

export function setAutoplay(on: boolean): void {
  writeString(KEYS.audioAuto, on ? "1" : "0");
}
