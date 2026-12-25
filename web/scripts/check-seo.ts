// Gate SEO trên dist/ (chạy sau astro build): title quá chung / trùng, thiếu description, số <h1>, canonical,
// sitemap khớp trang index được, breadcrumb trỏ đúng trang. Luật ở src/lib/seo-audit.ts.
// Chạy: npm run check:seo  (cần build trước; exit 1 nếu có lỗi)
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { auditSite, parsePage } from "../src/lib/seo-audit";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const MAX_SHOWN = 40;

if (!existsSync(join(dist, "sitemap.xml"))) {
  console.error("check:seo: chưa có dist/ — chạy astro build trước.");
  process.exit(1);
}
const pages = readdirSync(dist, { recursive: true, encoding: "utf-8" })
  .filter((f) => f.endsWith(".html"))
  .map((f) => parsePage(f.split(sep).join("/"), readFileSync(join(dist, f), "utf-8")));
const sitemap = [...readFileSync(join(dist, "sitemap.xml"), "utf-8").matchAll(/<loc>(.*?)<\/loc>/g)].map((m) =>
  (m[1] ?? "").replace(/&lt;/g, "<").replace(/&amp;/g, "&"),
);
const errors = auditSite(pages, sitemap);
if (errors.length > 0) {
  console.error(errors.slice(0, MAX_SHOWN).join("\n"));
  if (errors.length > MAX_SHOWN) console.error(`… và ${errors.length - MAX_SHOWN} lỗi khác`);
  console.error(`check:seo: ${errors.length} lỗi`);
  process.exit(1);
}
console.log(`check:seo: ${pages.length} trang, ${sitemap.length} URL trong sitemap — đạt.`);
