// Từ điển theo ngôn ngữ — chỉ dùng lúc build (frontmatter). Script trình duyệt không import file này để khỏi tải mọi
// ngôn ngữ: trang truyền chuỗi cần dùng qua data-* hoặc JSON nhúng (plan/da-ngon-ngu Q3).
import { en } from "./en";
import { type Locale, localeOfPath } from "./locales";
import { type Dict, vi } from "./vi";

const DICTS: Readonly<Record<Locale, Dict>> = { vi, en };

export const dict = (locale: Locale): Dict => DICTS[locale];

/** Từ điển của trang đang build: `pageDict(import.meta.env.BASE_URL, Astro.url.pathname)`. */
export const pageDict = (base: string, pathname: string): Dict => dict(localeOfPath(base, pathname));
