// Ngôn ngữ của site và đường dẫn theo ngôn ngữ (plan/da-ngon-ngu Q2).
// Tiếng Việt ở gốc ("/kanji/"), ngôn ngữ khác có tiền tố ("/en/kanji/"); phần sau tiền tố giống nhau (D2).
// Hàm thuần: nhận BASE_URL qua tham số vì chạy ở cả ba nơi — lúc build, trên trình duyệt và trong node --test.
// Cách dùng: frontmatter `pageBase(import.meta.env.BASE_URL, Astro.url.pathname)`,
//            <script>    `pageBase(import.meta.env.BASE_URL, location.pathname)`.
// File tĩnh (ảnh, mp3, favicon) KHÔNG theo ngôn ngữ → vẫn ghép thẳng BASE_URL.

export const LOCALES = ["vi", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE = "vi" as const satisfies Locale;

/** Tên ngôn ngữ viết bằng chính ngôn ngữ đó (nút đổi ngôn ngữ). */
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = { vi: "Tiếng Việt", en: "English" };

const isLocale = (s: string | undefined): s is Locale => (LOCALES as readonly string[]).includes(s ?? "");

/** Bỏ "/" cuối: "/jp-study/" → "/jp-study", "/" → "". */
const trimEnd = (base: string): string => base.replace(/\/$/, "");

/** Ngôn ngữ của một đường dẫn (đã gồm BASE_URL): "/jp-study/en/kanji/" → "en"; không có tiền tố → "vi". */
export function localeOfPath(base: string, pathname: string): Locale {
  const root = trimEnd(base);
  const rest = pathname === root || pathname.startsWith(`${root}/`) ? pathname.slice(root.length) : pathname;
  const first = rest.split("/")[1];
  return isLocale(first) ? first : DEFAULT_LOCALE;
}

/** Gốc link trang của một ngôn ngữ, không có "/" cuối: vi → "/jp-study" (hoặc ""), en → "/jp-study/en". */
export function localeBase(base: string, locale: Locale): string {
  return locale === DEFAULT_LOCALE ? trimEnd(base) : `${trimEnd(base)}/${locale}`;
}

/** Link tới một trang (path tương đối, vd "kanji/n5/" hoặc "/kanji/n5/") ở ngôn ngữ cho trước. */
export function localeHref(base: string, locale: Locale, path: string): string {
  return `${localeBase(base, locale)}/${path.replace(/^\//, "")}`;
}

/** Gốc link trang theo ngôn ngữ của trang đang mở, không có "/" cuối. */
export const pageBase = (base: string, pathname: string): string => localeBase(base, localeOfPath(base, pathname));

/** Phần đường dẫn sau ngôn ngữ, không "/" đầu, luôn có "/" cuối: "/jp-study/en/kanji/日" → "kanji/日/"; trang chủ → "". */
export function pathOf(base: string, pathname: string): string {
  const rest = pathname.slice(pageBase(base, pathname).length).replace(/^\/|\/$/g, "");
  return rest === "" ? "" : `${rest}/`;
}
