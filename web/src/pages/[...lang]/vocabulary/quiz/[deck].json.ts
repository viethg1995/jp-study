// File câu hỏi quiz từ vựng theo cấp × loại câu × nhóm bài (Q4-1, chia chunk Q12):
// /vocabulary/quiz/<n5|n4|n3>-<doc|nghia|tu|hv|dien>-<bài đầu>.json (lib/quiz/chunks.ts: Minna 5 bài, N3 3 bài/file).
// Sinh lúc build từ data/vocabulary (lib/quiz/vocab.ts); trang /vocabulary/quiz/ tải lười chunk của khoảng bài đang chọn.
// "Điền từ" đọc thêm bảng chia (data/conjugation) để hỏi cả câu có từ đích đã chia (Q4b) — chỉ lúc build.
import { withLocales } from "../../../../i18n/availability";
import { dict } from "../../../../i18n";
import { type Locale, localeOfPath } from "../../../../i18n/locales";
import type { APIRoute, GetStaticPaths } from "astro";
import { getData } from "../../../../i18n/data";
import { chunkFile, chunkStarts, splitByChunk } from "../../../../lib/quiz/chunks";
import { CONJ_GROUPS, buildConjTable } from "../../../../lib/quiz/conjugation";
import type { Deck, QuizItem } from "../../../../lib/quiz/types";
import { listenableIds } from "../../../../lib/audio-index";
import { LEVEL_LESSONS, VOCAB_KINDS, VOCAB_LEVELS, type VocabKindSlug, type VocabLevel, buildVocabDeck, slugsFor } from "../../../../lib/quiz/vocab";

export const getStaticPaths = withLocales("vocabulary", (locale) =>
  VOCAB_LEVELS.flatMap((level) =>
    slugsFor(VOCAB_KINDS, locale).flatMap((slug) =>
      chunkStarts(level, LEVEL_LESSONS[level]).map((start) => ({
        params: { deck: chunkFile(`${level}-${slug}`, start).replace(/\.json$/, "") },
        props: { level, slug, start },
      })),
    ),
  )) satisfies GetStaticPaths;

// Dựng deck đầy đủ một lần cho mỗi ngôn ngữ × cấp × loại rồi chia — các chunk cùng deck dùng chung (cùng tiến trình build).
const built = new Map<string, Promise<Map<number, QuizItem[]>>>();
async function chunksOf(locale: Locale, level: VocabLevel, slug: VocabKindSlug): Promise<Map<number, QuizItem[]>> {
  const all = [...(await getData(locale, "vocabulary")), ...(await getData(locale, "vocabularyN3"))].flatMap((l) => l.data.entries);
  let conj: ReturnType<typeof buildConjTable>[] = [];
  if (slug === "dien") {
    const forms = (await getData(locale, "conjForms")).map((f) => f.data).sort((a, b) => a.order - b.order);
    const entries = (await getData(locale, "conjEntries")).map((e) => e.data).sort((a, b) => a.order - b.order);
    conj = CONJ_GROUPS.map((g) => buildConjTable(g, entries, forms, dict(locale).quiz.conj));
  }
  const audio = slug === "nghe" ? listenableIds() : new Set<string>();
  return splitByChunk(buildVocabDeck(all, level, slug, conj, audio, dict(locale)).items, level, LEVEL_LESSONS[level]);
}

export const GET: APIRoute = async ({ props, url }) => {
  const locale = localeOfPath(import.meta.env.BASE_URL, url.pathname);
  const { level, slug, start } = props as { level: VocabLevel; slug: VocabKindSlug; start: number };
  const key = `${level}-${slug}`;
  let p = built.get(`${locale}/${key}`);
  if (!p) built.set(`${locale}/${key}`, (p = chunksOf(locale, level, slug)));
  const deck: Deck = { version: 1, name: chunkFile(key, start).replace(/\.json$/, ""), items: (await p).get(start) ?? [] };
  return new Response(JSON.stringify(deck), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
