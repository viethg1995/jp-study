// Nạp dữ liệu cho quiz Kanji + bộ thủ (file "_" không thành route). Chỉ pages/ gọi getData.
import { getData } from "../../../../i18n/data";
import type { Locale } from "../../../../i18n/locales";
import { type KanjiSource, kanjiSource } from "../../../../lib/quiz/kanji";

const cached = new Map<Locale, Promise<KanjiSource>>();

/** Một lần mỗi ngôn ngữ trong lượt build — 30 + 2 file Deck và 2 trang dùng chung. */
export function loadKanjiSource(locale: Locale): Promise<KanjiSource> {
  const hit = cached.get(locale);
  if (hit) return hit;
  const made = (async () =>
    kanjiSource(
      (await getData(locale, "kanji")).map((k) => k.data),
      (await getData(locale, "radicals")).map((r) => r.data),
      (await getData(locale, "strokes")).map((s) => s.data),
      (await getData(locale, "vocabularyN3")).flatMap((l) => l.data.entries),
    ))();
  cached.set(locale, made);
  return made;
}
