// Từ điển theo ngôn ngữ — chỉ dùng lúc build (frontmatter). Script trình duyệt không import file này để khỏi tải mọi
// ngôn ngữ: trang truyền chuỗi cần dùng qua data-* hoặc JSON nhúng (plan/da-ngon-ngu Q3).
import { en } from "./en";
import type { Locale } from "./locales";
import { type Dict, vi } from "./vi";

const DICTS: Readonly<Record<Locale, Dict>> = { vi, en };

export const dict = (locale: Locale): Dict => DICTS[locale];
