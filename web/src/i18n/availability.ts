// Phần nào của site đã mở ở ngôn ngữ nào (plan/da-ngon-ngu D5): chưa đủ bản dịch → không sinh trang.
// Mọi trang trong pages/[...lang]/ khai báo getStaticPaths bằng withLocales(phần, …).
import { DEFAULT_LOCALE, type Locale } from "./locales";

export type Section =
  | "home"
  | "vocabulary"
  | "word-pairs"
  | "pitch"
  | "kanji"
  | "radicals"
  | "conjugation"
  | "counters"
  | "connectives"
  | "practice"
  | "translation"
  | "games"
  | "info"; // Liên hệ, Chính sách

/** Ngôn ngữ đã mở, ngoài tiếng Việt (luôn mở). Bản dịch AI phải được user duyệt trước khi lên trang công khai. */
export const OPENED: Readonly<Record<Section, readonly Locale[]>> = {
  home: ["en"],
  vocabulary: ["en"],
  "word-pairs": ["en"],
  pitch: ["en"],
  kanji: ["en"],
  radicals: ["en"],
  conjugation: ["en"],
  counters: ["en"],
  connectives: ["en"],
  practice: ["en"],
  translation: ["en"],
  games: ["en"],
  info: ["en"],
};

/** Phần này đã mở ở ngôn ngữ `locale` chưa. */
export const isOpen = (section: Section, locale: Locale): boolean => locale === DEFAULT_LOCALE || OPENED[section].includes(locale);

/** Đường dẫn trang (không gồm ngôn ngữ, không "/" đầu) → phần. Dòng đứng trước được xét trước. */
const SECTION_PATHS: readonly (readonly [prefix: RegExp, section: Section])[] = [
  [/^$/, "home"],
  [/^(vocabulary|kanji)\/phi-thuyen\/|^chia-the\/duong-ray\/|^dem-so\/cua-hang\//, "games"],
  [/^vocabulary\/cap-tu\//, "word-pairs"],
  [/^vocabulary\/trong-am\//, "pitch"],
  [/^vocabulary\//, "vocabulary"],
  [/^kanji\/bo-thu\//, "radicals"],
  [/^kanji\//, "kanji"],
  [/^chia-the\//, "conjugation"],
  [/^dem-so\//, "counters"],
  [/^tu-noi\//, "connectives"],
  [/^luyen-tap\//, "practice"],
  [/^dich\//, "translation"],
  [/^(lien-he|chinh-sach-quyen-rieng-tu)\//, "info"],
];

/** Trang này có ở ngôn ngữ `locale` không. Trang ngoài danh sách (Sensei, Mời cà phê) chỉ có tiếng Việt; 404 không có bản tương ứng. */
export function hasPage(path: string, locale: Locale): boolean {
  if (/^404\b/.test(path)) return false;
  if (locale === DEFAULT_LOCALE) return true;
  const section = SECTION_PATHS.find(([re]) => re.test(path))?.[1];
  return section !== undefined && isOpen(section, locale);
}

export const localesOf = (section: Section): Locale[] => [DEFAULT_LOCALE, ...OPENED[section]];

interface StaticPath {
  params: Record<string, string | undefined>;
}
type WithLang<T extends StaticPath> = Omit<T, "params"> & { params: T["params"] & { lang: string | undefined } };

/** Nhân danh sách trang theo ngôn ngữ; tiếng Việt có lang = undefined → [...lang] rỗng, URL không đổi. */
export function expandLocales<T extends StaticPath>(paths: readonly T[], locales: readonly Locale[]): WithLang<T>[] {
  return locales.flatMap((l) =>
    paths.map((p) => ({ ...p, params: { ...p.params, lang: l === DEFAULT_LOCALE ? undefined : l } })),
  );
}

/**
 * getStaticPaths cho trang trong pages/[...lang]/. `paths` = hàm getStaticPaths của trang động, gọi một lần cho mỗi ngôn ngữ
 * (lấy dữ liệu bằng `getData(locale, …)`); trang tĩnh bỏ trống: `export const getStaticPaths = withLocales("kanji");`
 */
export function withLocales(section: Section): () => Promise<WithLang<StaticPath>[]>;
export function withLocales<T extends StaticPath>(section: Section, paths: (locale: Locale) => readonly T[] | Promise<readonly T[]>): () => Promise<WithLang<T>[]>;
export function withLocales(section: Section, paths: (locale: Locale) => readonly StaticPath[] | Promise<readonly StaticPath[]> = () => [{ params: {} }]) {
  return async () => (await Promise.all(localesOf(section).map(async (l) => expandLocales(await paths(l), [l])))).flat();
}
