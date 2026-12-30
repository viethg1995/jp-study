// Bảng chia gọn cho quiz chia thể (Q6-1): /chia-the/quiz/<dong-tu|tinh-tu-i|tinh-tu-na>-<minna|n3>.json — trang tải
// 1 file theo nhóm từ × sách rồi sinh câu hỏi trên trình duyệt (lib/quiz/conjugation.ts conjItems). Tách theo sách
// (Q12, lib/quiz/chunks.ts conjPath): câu chỉ dùng hàng của sách đang chọn (rowsOf) nên tách không đổi câu nào.
import { withLocales } from "../../../../i18n/availability";
import { localeOfPath } from "../../../../i18n/locales";
import { pageDict } from "../../../../i18n";
import type { APIRoute, GetStaticPaths } from "astro";
import { getData } from "../../../../i18n/data";
import { conjPath } from "../../../../lib/quiz/chunks";
import { CONJ_GROUPS, CONJ_GROUP_SLUG, type ConjGroupId, buildConjTable } from "../../../../lib/quiz/conjugation";

const BOOKS = ["minna", "n3"] as const;

export const getStaticPaths = withLocales("conjugation", () =>
  CONJ_GROUPS.flatMap((g) =>
    BOOKS.map((book) => ({ params: { group: conjPath(CONJ_GROUP_SLUG[g], book).replace(/^chia-the\/quiz\/|\.json$/g, "") }, props: { group: g, book } })),
  )) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props, url }) => {
  const locale = localeOfPath(import.meta.env.BASE_URL, url.pathname);
  const { group, book } = props as { group: ConjGroupId; book: (typeof BOOKS)[number] };
  const forms = (await getData(locale, "conjForms")).map((f) => f.data).sort((a, b) => a.order - b.order);
  const entries = (await getData(locale, "conjEntries")).map((e) => e.data).sort((a, b) => a.order - b.order);
  const table = buildConjTable(group, entries, forms, pageDict(import.meta.env.BASE_URL, url.pathname).quiz.conj);
  return new Response(JSON.stringify({ ...table, rows: table.rows.filter((r) => r.book === book) }), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
