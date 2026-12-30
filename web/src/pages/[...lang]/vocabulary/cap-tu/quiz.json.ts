// Câu hỏi quiz cặp từ (plan/cap-tu Q5): /vocabulary/cap-tu/quiz.json — một file cho mọi cấp, dùng chung cho
// /vocabulary/cap-tu/quiz/ và phần Từ vựng của /luyen-tap/ (lib/quiz/mix.ts).
import { withLocales } from "../../../../i18n/availability";
import { pageDict } from "../../../../i18n";
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import rawPairs from "../../../../../../data/word-pairs.json";
import type { Deck } from "../../../../lib/quiz/types";
import { buildWordPairDeck } from "../../../../lib/quiz/word-pairs";
import { wordPairFile } from "../../../../lib/schemas";

export const getStaticPaths = withLocales("word-pairs");

export const GET: APIRoute = async ({ url }) => {
  const vocab = [...(await getCollection("vocabulary")), ...(await getCollection("vocabularyN3"))].flatMap((l) => l.data.entries);
  const posOf = new Map(vocab.map((e) => [e.id, e.pos.code] as const));
  const teOf = new Map((await getCollection("conjEntries")).flatMap(({ data: e }) => e.forms.filter((f) => f.form === "te").map((f) => [e.vocab_id, f.kana] as const)));
  const deck: Deck = { version: 1, name: "cap-tu", items: buildWordPairDeck(wordPairFile.parse(rawPairs), posOf, teOf, pageDict(import.meta.env.BASE_URL, url.pathname)).items };
  return new Response(JSON.stringify(deck), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
