// Cấu hình menu — nguồn duy nhất cho thanh menu bên trái (Sidebar) và các thẻ phần học ở trang chủ.
// Icon là chữ Hán (glyph) mang nghĩa của phần học. Mục chưa có trang: href = null → hiện "Sắp có".
// Chữ hiển thị nằm ở từ điển i18n (nhánh `nav`), file này giữ cấu trúc, link và icon.
import { hasPage } from "../i18n/availability";
import type { Locale } from "../i18n/locales";
import type { Dict } from "../i18n/vi";

export interface NavChild {
  label: string;
  href: string; // tương đối với BASE_URL, không có "/" đầu
}

export interface NavItem {
  id: string;
  label: string;
  glyph: string; // chữ Hán làm icon
  glyphMeaning: string; // giải thích icon (tooltip)
  description: string; // mô tả ngắn cho thẻ ở trang chủ
  href: string | null;
  children?: NavChild[];
  featured?: boolean; // thẻ lớn ở trang chủ, hiện sẵn các link con
  home?: boolean; // chỉ hiện ở menu, không làm thẻ trang chủ
  extra?: boolean; // trang ngoài phần học (vd /sensei/): hiện ở menu, không làm thẻ trang chủ
}

/** Menu theo ngôn ngữ (`t` = dict(locale).nav): chỉ gồm trang đã mở ở ngôn ngữ đó. */
export function buildNav(t: Dict["nav"], locale: Locale): NavItem[] {
  const open = (href: string | null): boolean => href === null || hasPage(href, locale);
  return allItems(t)
    .filter((i) => open(i.href))
    .map((i) => (i.children ? { ...i, children: i.children.filter((c) => open(c.href)) } : i));
}

function allItems(t: Dict["nav"]): NavItem[] {
  const { vocabulary: v, kanji: k, conjugation: c, counters: n, translation: tr } = t;
  return [
    { id: "home", ...t.home, glyph: "家", description: "", href: "", home: true },
    {
      id: "vocabulary",
      label: v.label,
      glyph: "語",
      glyphMeaning: v.glyphMeaning,
      description: v.description,
      href: "vocabulary/",
      featured: true,
      children: [
        { label: v.n5, href: "vocabulary/n5/" },
        { label: v.n4, href: "vocabulary/n4/" },
        { label: v.n3, href: "vocabulary/n3/" },
        { label: v.pairs, href: "vocabulary/cap-tu/" },
        { label: v.pitch, href: "vocabulary/trong-am/" },
        { label: v.practice, href: "vocabulary/quiz/" },
        { label: v.game, href: "vocabulary/phi-thuyen/" },
      ],
    },
    {
      id: "kanji",
      label: k.label,
      glyph: "字",
      glyphMeaning: k.glyphMeaning,
      description: k.description,
      href: "kanji/",
      featured: true,
      children: [
        { label: "N5", href: "kanji/n5/" },
        { label: "N4", href: "kanji/n4/" },
        { label: "N3", href: "kanji/n3/" },
        { label: k.radicals, href: "kanji/bo-thu/" },
        { label: k.practice, href: "kanji/quiz/" },
        { label: k.game, href: "kanji/phi-thuyen/" },
      ],
    },
    {
      id: "conjugation",
      label: c.label,
      glyph: "活",
      glyphMeaning: c.glyphMeaning,
      description: c.description,
      href: "chia-the/",
      children: [
        { label: c.rules, href: "chia-the/" },
        { label: c.verbs, href: "chia-the/dong-tu/" },
        { label: c.iAdjectives, href: "chia-the/tinh-tu-i/" },
        { label: c.naAdjectives, href: "chia-the/tinh-tu-na/" },
        { label: c.practice, href: "chia-the/quiz/" },
        { label: c.game, href: "chia-the/duong-ray/" },
      ],
    },
    {
      id: "counters",
      label: n.label,
      glyph: "数",
      glyphMeaning: n.glyphMeaning,
      description: n.description,
      href: "dem-so/",
      children: [
        { label: n.counters, href: "dem-so/" },
        { label: n.numbers, href: "dem-so/so-dem/" },
        { label: n.soundChanges, href: "dem-so/bien-am/" },
        { label: n.practice, href: "dem-so/quiz/" },
        { label: n.game, href: "dem-so/cua-hang/" },
      ],
    },
    { id: "practice", ...t.practice, glyph: "練", href: "luyen-tap/" },
    {
      id: "translation",
      label: tr.label,
      glyph: "訳",
      glyphMeaning: tr.glyphMeaning,
      description: tr.description,
      href: "dich/",
      children: [
        { label: tr.sentences, href: "dich/" },
        { label: tr.passagesN5, href: "dich/doan/n5/" },
        { label: tr.passagesN4, href: "dich/doan/n4/" },
        { label: tr.passagesN3, href: "dich/doan/n3/" },
      ],
    },
    { id: "conjunctions", ...t.connectives, glyph: "接", href: "tu-noi/" },
    { id: "sensei", ...t.sensei, glyph: "師", href: "sensei/", extra: true },
    { id: "donate", ...t.donate, glyph: "茶", href: "moi-ca-phe/", extra: true },
  ];
}

/** Mục đang mở: so đường dẫn hiện tại (đã bỏ BASE_URL) với href. */
export function isActive(item: NavItem, path: string): boolean {
  if (item.href === null) return false;
  if (item.home) return path === "" || path === "/";
  return path.replace(/^\//, "").startsWith(item.href);
}
