// File câu hỏi quiz bộ thủ (Q5): /kanji/bo-thu/quiz/<ten|chu>.json — 214 bộ, lọc phạm vi trên trình duyệt (tag `scope`).
import { withLocales } from "../../../../../i18n/availability";
import { localeOfPath } from "../../../../../i18n/locales";
import { pageDict } from "../../../../../i18n";
import type { APIRoute, GetStaticPaths } from "astro";
import { RADICAL_KINDS, type RadicalKindSlug, buildRadicalDeck } from "../../../../../lib/quiz/kanji";
import type { Deck } from "../../../../../lib/quiz/types";
import { loadKanjiSource } from "../../quiz/_source";

export const getStaticPaths = withLocales("radicals", () =>
  (Object.keys(RADICAL_KINDS) as RadicalKindSlug[]).map((slug) => ({ params: { deck: slug }, props: { slug } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props, url }) => {
  const locale = localeOfPath(import.meta.env.BASE_URL, url.pathname);
  const { slug } = props as { slug: RadicalKindSlug };
  const { items } = buildRadicalDeck(await loadKanjiSource(locale), slug, pageDict(import.meta.env.BASE_URL, url.pathname));
  const deck: Deck = { version: 1, name: `radical-${slug}`, items };
  return new Response(JSON.stringify(deck), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
