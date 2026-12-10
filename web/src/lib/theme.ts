// Giao diện Sáng / Tối / Theo hệ thống (plan/che-do-toi). Màu nằm ở tokens.css (khối html[data-theme="dark"]);
// file này chỉ đọc/ghi jp:theme qua storage.ts và gắn / bỏ <html data-theme="dark">.
// Trang có <html data-theme-lock="light"> (trang vui /sensei/, /moi-ca-phe/, /lien-he/) luôn sáng.
import { KEYS, readString, writeString } from "./storage.ts";

export type ThemePref = "system" | "light" | "dark";
export const THEME_PREFS: readonly ThemePref[] = ["system", "light", "dark"];
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Giá trị lưu → lựa chọn; null / rỗng / lạ → "system". */
export function parseThemePref(v: string | null | undefined): ThemePref {
  return v === "light" || v === "dark" ? v : "system";
}

/** Chế độ thật sự áp: "system" theo hệ điều hành. */
export function effectiveTheme(pref: ThemePref, systemDark: boolean): "light" | "dark" {
  return pref === "dark" || (pref === "system" && systemDark) ? "dark" : "light";
}

export function themeLocked(): boolean {
  return document.documentElement.dataset.themeLock === "light";
}

// Lựa chọn trong phiên: storage bị chặn thì vẫn nhớ trong trang đang mở.
let current: ThemePref | null = null;

export function getThemePref(): ThemePref {
  return (current ??= parseThemePref(readString(KEYS.theme)));
}

/** Thanh địa chỉ trên điện thoại cùng màu header (bg-surface). Đọc từ token lúc chạy → không viết mã màu ở đây. */
function syncThemeColor(): void {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
  }
  meta.content = getComputedStyle(document.documentElement).getPropertyValue("--color-surface").trim();
}

/** Gắn / bỏ data-theme theo lựa chọn (không ghi storage). */
export function applyTheme(pref: ThemePref): void {
  const dark = !themeLocked() && effectiveTheme(pref, matchMedia(DARK_QUERY).matches) === "dark";
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  syncThemeColor();
}

/** Áp ngay + ghi nhớ. */
export function setThemePref(v: ThemePref): void {
  current = v;
  applyTheme(v);
  writeString(KEYS.theme, v);
}

/** Gọi một lần mỗi trang: đồng bộ theme-color; "Theo hệ thống" đổi theo hệ điều hành ngay khi đang mở;
 *  tab khác đổi lựa chọn → tab này đổi theo. onChange: cập nhật nút chọn. */
export function initTheme(onChange?: (pref: ThemePref) => void): void {
  syncThemeColor();
  matchMedia(DARK_QUERY).addEventListener("change", () => {
    if (getThemePref() === "system") applyTheme("system");
  });
  addEventListener("storage", (e) => {
    if (e.key !== KEYS.theme) return;
    current = parseThemePref(e.newValue);
    applyTheme(current);
    onChange?.(current);
  });
}
