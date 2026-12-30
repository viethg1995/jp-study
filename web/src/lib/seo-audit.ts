// Kiểm tra SEO trên HTML đã build — hàm thuần, dùng trong gate scripts/check-seo.ts.
import { VIETNAMESE } from "../i18n/content";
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
  lang: string; // <html lang>
  alternates: { lang: string; href: string }[]; // <link rel="alternate" hreflang>
  leftover: string | null; // trang không phải tiếng Việt: đoạn đầu tiên còn chữ Việt
  links: string[]; // href nội bộ ("/…"), bỏ query và #
}

const unescape = (s: string): string =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;|&#34;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** Ngôn ngữ theo đường dẫn trong dist: "en/kanji/index.html" → "en". */
export const langOfFile = (path: string): string => (/^en\//.test(path) ? "en" : "vi");

/** Đoạn đầu tiên còn chữ Việt (bỏ chú thích HTML, thẻ ghi rõ lang="vi": nút "Tiếng Việt"); null = không còn. */
export function vietnameseLeft(text: string): string | null {
  const clean = text.replace(/<!--.*?-->|<script type="module">.*?<\/script>/gs, "").replace(/<(\w+)\b[^>]*\slang="vi"[^>]*>.*?<\/\1>/gs, "");
  const m = VIETNAMESE.exec(clean);
  return m ? clean.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, " ") : null;
}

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
    lang: pick(/<html[^>]*\slang="([^"]*)"/),
    alternates: [...html.matchAll(/<link rel="alternate" hreflang="([^"]*)" href="([^"]*)"/g)].map((m) => ({ lang: m[1]!, href: unescape(m[2]!) })),
    leftover: langOfFile(path) === "vi" ? null : vietnameseLeft(html),
    links: [...new Set([...html.matchAll(/<a\b[^>]*?\shref="(\/[^"#?]*)/g)].map((m) => unescape(m[1]!)))],
  };
}

/** Link nội bộ trỏ tới file không có trong dist. `files`: đường dẫn trong dist; `base`: BASE_PATH. */
export function brokenLinks(pages: readonly Pick<SeoPage, "path" | "links">[], files: ReadonlySet<string>, base: string): string[] {
  const root = base.replace(/\/$/, "");
  const out: string[] = [];
  for (const p of pages) {
    for (const href of p.links) {
      const rel = decodeURIComponent(href.startsWith(`${root}/`) ? href.slice(root.length + 1) : href.slice(1));
      if (!files.has(rel === "" || rel.endsWith("/") ? `${rel}index.html` : rel) && !files.has(`${rel}/index.html`)) out.push(`${p.path}: link hỏng ${href}`);
    }
  }
  return out;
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
  for (const p of pages) {
    if (p.redirect) continue;
    if (p.lang !== langOfFile(p.path)) errors.push(`${p.path}: <html lang="${p.lang}"> không khớp đường dẫn`);
    if (p.leftover !== null) errors.push(`${p.path}: còn chữ tiếng Việt "…${p.leftover}…"`);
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
  // hreflang phải hai chiều và có chính trang đó, không thì Google bỏ qua cả nhóm
  const altOf = new Map(content.map((p) => [p.canonical, new Map(p.alternates.map((a) => [a.lang, a.href]))]));
  for (const p of content) {
    if (p.alternates.length === 0) {
      if (langOfFile(p.path) !== "vi") errors.push(`${p.path}: thiếu hreflang`);
      continue;
    }
    const alt = altOf.get(p.canonical)!;
    if (alt.get(p.lang) !== p.canonical) errors.push(`${p.path}: hreflang "${p.lang}" không trỏ về chính trang`);
    if (alt.get("x-default") !== alt.get("vi")) errors.push(`${p.path}: hreflang x-default phải là bản tiếng Việt`);
    for (const [lang, href] of alt) {
      const back = altOf.get(href);
      if (!back) errors.push(`${p.path}: hreflang ${lang} trỏ tới trang không tồn tại ${href}`);
      else if (back.get(p.lang) !== p.canonical) errors.push(`${p.path}: ${href} không có hreflang ngược lại`);
    }
  }
  const listed = new Set(sitemap);
  for (const p of content) {
    if (p.canonical === "") errors.push(`${p.path}: thiếu canonical`);
    else if (!listed.has(p.canonical)) errors.push(`${p.path}: không có trong sitemap.xml`);
    for (const url of p.breadcrumbs) if (!canonicals.has(url)) errors.push(`${p.path}: breadcrumb trỏ tới trang không tồn tại ${url}`);
  }
  for (const url of listed) if (!canonicals.has(url)) errors.push(`sitemap.xml: ${url} là trang noindex, chuyển hướng hoặc không tồn tại`);
  return errors;
}
