import assert from "node:assert/strict";
import { test } from "node:test";
import { auditSite, parsePage } from "./seo-audit";

const URL_HOME = "https://x.dev/";
const URL_A = "https://x.dev/a/";
const DESC = "Mô tả đủ dài để vượt qua mức tối thiểu năm mươi ký tự của gate";

interface Opt { title?: string; desc?: string; canonical?: string; h1?: number; head?: string }
const page = (path: string, o: Opt = {}) =>
  parsePage(
    path,
    `<head><title>${o.title ?? `Tiêu đề đủ dài của trang ${path} · Lu-JP`}</title><meta name="description" content="${o.desc ?? `${DESC} ${path}`}">` +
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
