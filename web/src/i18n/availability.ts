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

/** Ngôn ngữ đã mở, ngoài tiếng Việt (luôn mở). Bật từng phần ở Q6–Q9, sau khi user duyệt bản dịch. */
export const OPENED: Readonly<Record<Section, readonly Locale[]>> = {
  home: [],
  vocabulary: [],
  "word-pairs": [],
  pitch: [],
  kanji: [],
  radicals: [],
  conjugation: [],
  counters: [],
  connectives: [],
  practice: [],
  translation: [],
  games: [],
  info: [],
};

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
 * getStaticPaths cho trang trong pages/[...lang]/. `paths` = hàm getStaticPaths của trang động;
 * trang tĩnh bỏ trống: `export const getStaticPaths = withLocales("kanji");`
 */
export function withLocales(section: Section): () => Promise<WithLang<StaticPath>[]>;
export function withLocales<T extends StaticPath>(section: Section, paths: () => readonly T[] | Promise<readonly T[]>): () => Promise<WithLang<T>[]>;
export function withLocales(section: Section, paths: () => readonly StaticPath[] | Promise<readonly StaticPath[]> = () => [{ params: {} }]) {
  return async () => expandLocales(await paths(), localesOf(section));
}
