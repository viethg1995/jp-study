// Cấu hình menu — nguồn duy nhất cho thanh menu bên trái (Sidebar) và các thẻ phần học ở trang chủ.
// Icon là chữ Hán (glyph) mang nghĩa của phần học. Mục chưa có trang: href = null → hiện "Sắp có".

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

export const NAV: NavItem[] = [
  { id: "home", label: "Trang chủ", glyph: "家", glyphMeaning: "家 — nhà", description: "", href: "", home: true },
  {
    id: "vocabulary",
    label: "Từ vựng",
    glyph: "語",
    glyphMeaning: "語 — ngôn ngữ, từ",
    description: "Từ vựng theo bài: kanji, furigana, âm Hán-Việt, câu ví dụ, flashcard",
    href: "vocabulary/",
    featured: true,
    children: [
      { label: "N5 · Bài 1–25", href: "vocabulary/n5/" },
      { label: "N4 · Bài 26–50", href: "vocabulary/n4/" },
      { label: "N3 · Bài 1–14", href: "vocabulary/n3/" },
      { label: "Cặp từ", href: "vocabulary/cap-tu/" },
      { label: "Trọng âm", href: "vocabulary/trong-am/" },
      { label: "Luyện tập", href: "vocabulary/quiz/" },
      { label: "Phi thuyền chữ (game)", href: "vocabulary/phi-thuyen/" },
    ],
  },
  {
    id: "kanji",
    label: "Kanji",
    glyph: "字",
    glyphMeaning: "字 — chữ",
    description: "Chữ Hán trong từ vựng: âm On/Kun, Hán-Việt, bộ thủ, số nét",
    href: "kanji/",
    featured: true,
    children: [
      { label: "N5", href: "kanji/n5/" },
      { label: "N4", href: "kanji/n4/" },
      { label: "N3", href: "kanji/n3/" },
      { label: "Bộ thủ", href: "kanji/bo-thu/" },
      { label: "Luyện tập", href: "kanji/quiz/" },
      { label: "Phi thuyền Kanji (game)", href: "kanji/phi-thuyen/" },
    ],
  },
  {
    id: "conjugation",
    label: "Chia thể",
    glyph: "活",
    glyphMeaning: "活 — 活用: chia thể",
    description: "Chia động từ, tính từ, danh từ từ thể ます theo cách học ở Việt Nam",
    href: "chia-the/",
    children: [
      { label: "Quy tắc", href: "chia-the/" },
      { label: "Động từ", href: "chia-the/dong-tu/" },
      { label: "Tính từ い", href: "chia-the/tinh-tu-i/" },
      { label: "Tính từ な", href: "chia-the/tinh-tu-na/" },
      { label: "Luyện tập", href: "chia-the/quiz/" },
      { label: "Bẻ ghi đường ray (game)", href: "chia-the/duong-ray/" },
    ],
  },
  {
    id: "counters",
    label: "Đếm số",
    glyph: "数",
    glyphMeaning: "数 — số",
    description: "Số đếm, trợ số từ (～人, ～枚, ～本…), biến âm và ví dụ",
    href: "dem-so/",
    children: [
      { label: "Trợ số từ", href: "dem-so/" },
      { label: "Số đếm", href: "dem-so/so-dem/" },
      { label: "Biến âm", href: "dem-so/bien-am/" },
      { label: "Luyện tập", href: "dem-so/quiz/" },
      { label: "Cửa hàng 数え (game)", href: "dem-so/cua-hang/" },
    ],
  },
  {
    id: "practice",
    label: "Luyện tập",
    glyph: "練",
    glyphMeaning: "練 — luyện tập",
    description: "Ôn tổng hợp từ vựng, Kanji, chia thể, đếm số theo bài đã học",
    href: "luyen-tap/",
  },
  {
    id: "translation",
    label: "Luyện dịch",
    glyph: "訳",
    glyphMeaning: "訳 — dịch",
    description: "Dịch đoạn văn tiếng Việt, tiếng Anh sang tiếng Nhật, AI chấm và chỉ ra câu sai",
    href: "dich/",
    children: [
      { label: "Câu đơn", href: "dich/" },
      { label: "Đoạn văn N5", href: "dich/doan/n5/" },
      { label: "Đoạn văn N4", href: "dich/doan/n4/" },
      { label: "Đoạn văn N3", href: "dich/doan/n3/" },
    ],
  },
  {
    id: "conjunctions",
    label: "Từ nối",
    glyph: "接",
    glyphMeaning: "接 — 接続詞: từ nối",
    description: "Từ nối câu và mẫu nối mệnh đề (から, のに, ても…): ý nghĩa, cách nối, phân biệt, ví dụ",
    href: "tu-noi/",
  },
  {
    id: "sensei",
    label: "Sensei",
    glyph: "師",
    glyphMeaning: "師 — thầy, cô giáo",
    description: "Cô giáo đã dạy tôi tiếng Nhật",
    href: "sensei/",
    extra: true,
  },
  {
    id: "donate",
    label: "Mời cà phê",
    glyph: "茶",
    glyphMeaning: "茶 — trà, mời một ly nhé",
    description: "Mời người làm trang một ly cà phê",
    href: "moi-ca-phe/",
    extra: true,
  },
];

/** Mục đang mở: so đường dẫn hiện tại (đã bỏ BASE_URL) với href. */
export function isActive(item: NavItem, path: string): boolean {
  if (item.href === null) return false;
  if (item.home) return path === "" || path === "/";
  return path.replace(/^\//, "").startsWith(item.href);
}
