import assert from "node:assert/strict";
import { test } from "node:test";
import { auditSite, brokenLinks, parsePage } from "./seo-audit";

const URL_HOME = "https://x.dev/";
const URL_A = "https://x.dev/a/";
const DESC = "Mô tả đủ dài để vượt qua mức tối thiểu năm mươi ký tự của gate";

interface Opt { title?: string; desc?: string; canonical?: string; h1?: number; head?: string }
const page = (path: string, o: Opt = {}) =>
  parsePage(
    path,
    `<html lang="vi"><head><title>${o.title ?? `Tiêu đề đủ dài của trang ${path} · Lu-JP`}</title><meta name="description" content="${o.desc ?? `${DESC} ${path}`}">` +
      `<link rel="canonical" href="${o.canonical ?? URL_A}">${o.head ?? ""}</head>${"<h1>x</h1>".repeat(o.h1 ?? 1)}`,
  );
const home = page("index.html", { canonical: URL_HOME });
const NOINDEX = '<meta name="robots" content="noindex">';

test("site đúng → không lỗi", () => {
  assert.deepEqual(auditSite([home, page("a/index.html")], [URL_HOME, URL_A]), []);
});

test("bắt title chung chung, thiếu description, sai số h1", () => {
  const errors = auditSite([home, page("a/index.html", { title: "Kanji · Lu-JP", desc: "", h1: 2 })], [URL_HOME, URL_A]);
  assert.equal(errors.length, 3);
  assert.match(errors[0]!, /title quá ngắn/);
});

test("bắt title trùng", () => {
  const title = "Tiêu đề giống hệt nhau · Lu-JP";
  const pages = [home, page("a/index.html", { title }), page("b/index.html", { title, canonical: "https://x.dev/b/" })];
  assert.deepEqual(auditSite(pages, [URL_HOME, URL_A, "https://x.dev/b/"]), ["b/index.html: title trùng với a/index.html"]);
});

test("sitemap chứa trang noindex, thiếu trang index được", () => {
  const errors = auditSite([home, page("a/index.html", { head: NOINDEX })], [URL_A]);
  assert.match(errors.join("\n"), /index\.html: không có trong sitemap/);
  assert.match(errors.join("\n"), /sitemap\.xml: https:\/\/x\.dev\/a\/ là trang noindex/);
});

test("breadcrumb trỏ tới trang không tồn tại", () => {
  const ld = JSON.stringify({ "@type": "BreadcrumbList", itemListElement: [{ item: URL_HOME }, { item: "https://x.dev/mat/" }] });
  const errors = auditSite([home, page("a/index.html", { head: `<script type="application/ld+json">${ld}</script>` })], [URL_HOME, URL_A]);
  assert.deepEqual(errors, ["a/index.html: breadcrumb trỏ tới trang không tồn tại https://x.dev/mat/"]);
});

test("bản noindex toàn site: bỏ qua sitemap nhưng vẫn kiểm tra title", () => {
  const pages = [page("index.html", { head: NOINDEX }), page("a/index.html", { head: NOINDEX, title: "Kanji" })];
  const errors = auditSite(pages, [URL_HOME, URL_A]);
  assert.equal(errors.length, 1);
  assert.match(errors[0]!, /title quá ngắn/);
});

// ---- bản tiếng Anh (plan/da-ngon-ngu Q6)
const URL_EN = "https://x.dev/en/a/";
const alt = (langs: Record<string, string>): string => Object.entries(langs).map(([l, h]) => `<link rel="alternate" hreflang="${l}" href="${h}"/>`).join("");
const PAIR = alt({ vi: URL_A, en: URL_EN, "x-default": URL_A });
const EN: Opt = { title: "A long enough English title · Lu-JP", desc: "A description that is long enough to pass the fifty character minimum", canonical: URL_EN };
const bilingual = (vi: Opt, en: Opt, body = "") => [
  home,
  page("a/index.html", { head: PAIR, ...vi }),
  parsePage("en/a/index.html", `<html lang="en"><head><title>${EN.title}</title><meta name="description" content="${EN.desc}"><link rel="canonical" href="${URL_EN}">${en.head ?? PAIR}</head><h1>x</h1>${body}`),
];
const SITEMAP = [URL_HOME, URL_A, URL_EN];

test("hreflang hai chiều → không lỗi; thiếu hoặc một chiều → báo", () => {
  assert.deepEqual(auditSite(bilingual({}, {}), SITEMAP), []);
  assert.match(auditSite(bilingual({}, { head: " " }), SITEMAP).join("\n"), /en\/a\/index\.html: thiếu hreflang/);
  assert.notDeepEqual(auditSite(bilingual({ head: " " }, {}), SITEMAP), []);
});

test("trang tiếng Anh còn chữ Việt → báo, trừ thẻ lang=\"vi\", chú thích và mã script", () => {
  assert.match(auditSite(bilingual({}, {}, "<p>Từ vựng</p>"), SITEMAP).join("\n"), /còn chữ tiếng Việt/);
  const ok = '<a lang="vi" href="/a/">Tiếng Việt</a><!-- chú thích --><script type="module">s.replace(/đ/g,"d")</script><p>café</p>';
  assert.deepEqual(auditSite(bilingual({}, {}, ok), SITEMAP), []);
});

test("brokenLinks: link tới file không có trong dist, hiểu BASE_PATH và ?query", () => {
  const p = parsePage("a/index.html", '<html lang="vi"><a href="/r/a/?x=1">1</a><a class="c" href="/r/b/">2</a><a href="https://y.dev/z/">3</a>');
  assert.deepEqual(brokenLinks([p], new Set(["a/index.html"]), "/r/"), ["a/index.html: link hỏng /r/b/"]);
});
