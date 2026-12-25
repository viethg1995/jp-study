// Kiểm tra SEO trên HTML đã build — hàm thuần, dùng trong gate scripts/check-seo.ts.
import { SITE_NAME } from "./seo";

/** Title (bỏ đuôi " · Lu-JP") ngắn hơn mức này là quá chung, vd "Kanji", "Từ vựng". */
export const MIN_TITLE = 15;
export const MIN_DESCRIPTION = 50;

export interface SeoPage {
  path: string; // đường dẫn trong dist, vd "kanji/日/index.html"
  title: string;
  description: string;
  canonical: string;
  h1: number;
  noindex: boolean;
  redirect: boolean; // trang meta refresh
  breadcrumbs: string[]; // URL trong JSON-LD BreadcrumbList
}

const unescape = (s: string): string =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;|&#34;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

export function parsePage(path: string, html: string): SeoPage {
  const pick = (re: RegExp): string => unescape(re.exec(html)?.[1] ?? "").trim();
  const breadcrumbs = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
    .map((m) => JSON.parse(m[1] ?? "null") as { "@type"?: string; itemListElement?: { item: string }[] })
    .filter((ld) => ld["@type"] === "BreadcrumbList")
    .flatMap((ld) => (ld.itemListElement ?? []).map((i) => i.item));
  return {
    path,
    title: pick(/<title>(.*?)<\/title>/s),
    description: pick(/<meta name="description" content="([^"]*)"/),
    canonical: pick(/<link rel="canonical" href="([^"]*)"/),
    h1: (html.match(/<h1[\s>]/g) ?? []).length,
    noindex: /<meta name="robots" content="noindex/.test(html),
    redirect: html.includes('http-equiv="refresh"'),
    breadcrumbs,
  };
}

/** Lỗi SEO của cả site; rỗng = đạt. Bản noindex toàn site (GitHub Pages) → bỏ kiểm tra canonical / sitemap. */
export function auditSite(pages: SeoPage[], sitemap: string[]): string[] {
  const errors: string[] = [];
  const siteNoindex = pages.find((p) => p.path === "index.html")?.noindex === true;
  const content = pages.filter((p) => !p.redirect && p.path !== "404.html" && (siteNoindex || !p.noindex));

  const suffix = ` · ${SITE_NAME}`;
  for (const p of content) {
    const body = p.title.endsWith(suffix) ? p.title.slice(0, -suffix.length) : p.title;
    if (body.length < MIN_TITLE) errors.push(`${p.path}: title quá ngắn / quá chung "${p.title}" (cần ≥ ${MIN_TITLE} ký tự)`);
    if (p.description.length < MIN_DESCRIPTION) errors.push(`${p.path}: thiếu description hoặc ngắn hơn ${MIN_DESCRIPTION} ký tự`);
    if (p.h1 !== 1) errors.push(`${p.path}: có ${p.h1} thẻ <h1> (cần đúng 1)`);
  }
  for (const key of ["title", "description"] as const) {
    const seen = new Map<string, string>();
    for (const p of content) {
      if (p[key] === "") continue;
      const first = seen.get(p[key]);
      if (first === undefined) seen.set(p[key], p.path);
      else errors.push(`${p.path}: ${key} trùng với ${first}`);
    }
  }
  if (siteNoindex) return errors;

  const canonicals = new Set(content.map((p) => p.canonical));
  const listed = new Set(sitemap);
  for (const p of content) {
    if (p.canonical === "") errors.push(`${p.path}: thiếu canonical`);
    else if (!listed.has(p.canonical)) errors.push(`${p.path}: không có trong sitemap.xml`);
    for (const url of p.breadcrumbs) if (!canonicals.has(url)) errors.push(`${p.path}: breadcrumb trỏ tới trang không tồn tại ${url}`);
  }
  for (const url of listed) if (!canonicals.has(url)) errors.push(`sitemap.xml: ${url} là trang noindex, chuyển hướng hoặc không tồn tại`);
  return errors;
}
