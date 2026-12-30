// Câu hỏi quiz cặp từ (plan/cap-tu Q5): /vocabulary/cap-tu/quiz.json — một file cho mọi cấp, dùng chung cho
// /vocabulary/cap-tu/quiz/ và phần Từ vựng của /luyen-tap/ (lib/quiz/mix.ts).
import { withLocales } from "../../../../i18n/availability";
import { localeOfPath } from "../../../../i18n/locales";
import { pageDict } from "../../../../i18n";
import type { APIRoute } from "astro";
import { getData, getWordPairs } from "../../../../i18n/data";
import type { Deck } from "../../../../lib/quiz/types";
import { buildWordPairDeck } from "../../../../lib/quiz/word-pairs";

export const getStaticPaths = withLocales("word-pairs");

export const GET: APIRoute = async ({ url }) => {
  const locale = localeOfPath(import.meta.env.BASE_URL, url.pathname);
  const vocab = [...(await getData(locale, "vocabulary")), ...(await getData(locale, "vocabularyN3"))].flatMap((l) => l.data.entries);
  const posOf = new Map(vocab.map((e) => [e.id, e.pos.code] as const));
  const teOf = new Map((await getData(locale, "conjEntries")).flatMap(({ data: e }) => e.forms.filter((f) => f.form === "te").map((f) => [e.vocab_id, f.kana] as const)));
  const deck: Deck = { version: 1, name: "cap-tu", items: buildWordPairDeck(getWordPairs(locale), posOf, teOf, pageDict(import.meta.env.BASE_URL, url.pathname)).items };
  return new Response(JSON.stringify(deck), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
