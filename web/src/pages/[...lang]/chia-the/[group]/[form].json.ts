// Dữ liệu một thể cho bảng chia (tải lười khi người học chọn thể): { vocab_id: [ruby, quy tắc] | null }.
// null = từ đó không dùng thể này. Sinh lúc build → file tĩnh /chia-the/<nhóm>/<thể>.json
import { withLocales } from "../../../../i18n/availability";
import { localeOfPath } from "../../../../i18n/locales";
import type { APIRoute, GetStaticPaths } from "astro";
import { getData } from "../../../../i18n/data";
import { GROUP_OF_KIND, GROUP_SLUG, LIST_GROUPS } from "../../../../lib/conjugation";

export const getStaticPaths = withLocales("conjugation", async (locale) => {
  const forms = (await getData(locale, "conjForms")).map((f) => f.data);
  return forms
    .filter((f) => LIST_GROUPS.includes(f.group))
    .map((f) => ({ params: { group: GROUP_SLUG[f.group], form: f.id }, props: { group: f.group, form: f.id } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props, url }) => {
  const locale = localeOfPath(import.meta.env.BASE_URL, url.pathname);
  const { group, form } = props as { group: string; form: string };
  const out: Record<string, [string, string] | null> = {};
  for (const { data: e } of await getData(locale, "conjEntries")) {
    if (GROUP_OF_KIND[e.kind] !== group) continue;
    const v = e.forms.find((x) => x.form === form);
    out[e.vocab_id] = v ? [v.ruby, v.rule] : null;
  }
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
