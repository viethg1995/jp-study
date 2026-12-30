// Gate SEO trên dist/ (chạy sau astro build): title quá chung / trùng, thiếu description, số <h1>, canonical,
// hreflang hai chiều, chữ Việt sót ở /en/ (HTML + JSON), link nội bộ hỏng, sitemap khớp trang index được, breadcrumb trỏ đúng trang. Luật ở src/lib/seo-audit.ts.
// Chạy: npm run check:seo  (cần build trước; exit 1 nếu có lỗi)
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { auditSite, brokenLinks, parsePage, vietnameseLeft } from "../src/lib/seo-audit";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const MAX_SHOWN = Number(process.env.SEO_MAX ?? 40);

if (!existsSync(join(dist, "sitemap.xml"))) {
  console.error("check:seo: chưa có dist/ — chạy astro build trước.");
  process.exit(1);
}
const files = readdirSync(dist, { recursive: true, encoding: "utf-8" }).map((f) => f.split(sep).join("/"));
const read = (f: string): string => readFileSync(join(dist, f), "utf-8");
const pages = files.filter((f) => f.endsWith(".html")).map((f) => parsePage(f, read(f)));
const sitemap = [...readFileSync(join(dist, "sitemap.xml"), "utf-8").matchAll(/<loc>(.*?)<\/loc>/g)].map((m) =>
  (m[1] ?? "").replace(/&lt;/g, "<").replace(/&amp;/g, "&"),
);
const jsonLeft = files
  .filter((f) => /^en\/.*\.json$/.test(f))
  .flatMap((f) => {
    const left = vietnameseLeft(read(f));
    return left === null ? [] : [`${f}: còn chữ tiếng Việt "…${left}…"`];
  });
const errors = [...auditSite(pages, sitemap), ...jsonLeft, ...brokenLinks(pages, new Set(files), process.env.BASE_PATH ?? "/")];
if (errors.length > 0) {
  console.error(errors.slice(0, MAX_SHOWN).join("\n"));
  if (errors.length > MAX_SHOWN) console.error(`… và ${errors.length - MAX_SHOWN} lỗi khác`);
  console.error(`check:seo: ${errors.length} lỗi`);
  process.exit(1);
}
console.log(`check:seo: ${pages.length} trang, ${sitemap.length} URL trong sitemap — đạt.`);
