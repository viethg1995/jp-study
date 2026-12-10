// Cỡ chữ toàn site 小 Tiểu / 中 Trung / 大 Đại (plan/co-chu). Hệ số nằm ở CSS (global.css, html[data-fs]);
// file này chỉ biết chữ cái s/m/l: đọc/ghi jp:font-scale qua storage.ts và gắn <html data-fs>.
import { KEYS, readString, writeString } from "./storage.ts";

export type FontScale = "s" | "m" | "l";
export const FONT_SCALES: readonly FontScale[] = ["s", "m", "l"];

/** Giá trị lưu → cỡ chữ; null / rỗng / lạ → "s" (Tiểu). */
export function parseFontScale(v: string | null | undefined): FontScale {
  return v === "m" || v === "l" ? v : "s";
}

/** Cỡ đang áp trên trang (script đầu trang đã gắn data-fs) — không đọc storage lần nữa. */
export function currentFontScale(): FontScale {
  return parseFontScale(document.documentElement.dataset.fs);
}

/** Gắn data-fs lên <html> ("s" → bỏ thuộc tính, giống trang chưa chọn gì). */
export function applyFontScale(v: FontScale): void {
  if (v === "s") delete document.documentElement.dataset.fs;
  else document.documentElement.dataset.fs = v;
}

export function getFontScale(): FontScale {
  return parseFontScale(readString(KEYS.fontScale));
}

/** Áp ngay + ghi nhớ (bộ nhớ trình duyệt bị chặn → vẫn áp trong trang, chỉ mất ghi nhớ). */
export function setFontScale(v: FontScale): void {
  applyFontScale(v);
  writeString(KEYS.fontScale, v);
}
