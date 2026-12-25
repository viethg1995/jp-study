// Hằng số + tiện ích SEO dùng chung (Base.astro và các trang tự soạn description).

/** Tên thương hiệu: logo chữ ở header, đuôi <title>, og:site_name, tên site trên Google (JSON-LD). */
export const SITE_NAME = "Lu-JP";
export const SITE_TAGLINE = "Học tiếng Nhật N5–N3 cho người Việt";
export const DEFAULT_DESCRIPTION =
  "Học tiếng Nhật N5–N3 miễn phí cho người Việt theo Minna no Nihongo: từ vựng có ví dụ, Kanji kèm âm Hán-Việt, chia thể, cách đếm và bài luyện tập.";
/** Tên Latin của giáo trình みんなの日本語 — dùng trong title / H1 / description vì người Việt tìm bằng tên này. */
export const MINNA = "Minna no Nihongo";

/** Gộp khoảng trắng và cắt ở ranh giới từ cho vừa meta description (~160 ký tự). */
export function clip(text: string, max = 160): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:·–-]+$/, "")}…`;
}

/** Bỏ cú pháp ruby {漢字|かな} → 漢字. */
export const plainRuby = (r: string): string => r.replace(/\{([^{}|]+)\|[^{}|]+\}/g, "$1");
