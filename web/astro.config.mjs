// @ts-check
import { cpSync, createReadStream, existsSync, readFileSync, readdirSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// GitHub Pages: đặt khi deploy, vd SITE_URL=https://<user>.github.io BASE_PATH=/<repo>
// Chạy local: mặc định site localhost, base "/".
const SITE = process.env.SITE_URL ?? "http://localhost:4321";
const BASE = process.env.BASE_PATH ?? "/";

/** Trang HTML chỉ để chuyển hướng (meta refresh). */
function isRedirect(/** @type {URL} */ file) {
  return existsSync(file) && readFileSync(file, "utf-8").includes('http-equiv="refresh"');
}

/**
 * Ghi dist/sitemap.xml từ danh sách trang HTML đã build (không cần thêm dependency).
 * Không ghi <lastmod>: ngày build không phải ngày sửa nội dung, Google bỏ qua lastmod không chính xác.
 * Bỏ trang 404, endpoint có đuôi file (.json, .txt) và trang chuyển hướng (meta refresh, vd đường dẫn cũ của thể ません).
 * @returns {import("astro").AstroIntegration}
 */
function sitemap() {
  return {
    name: "jp-sitemap",
    hooks: {
      "astro:build:done": ({ dir, pages, logger }) => {
        const root = new URL(BASE.replace(/\/?$/, "/"), SITE);
        const esc = (/** @type {string} */ s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
        const urls = pages
          .map((p) => p.pathname.replace(/^\//, ""))
          .filter((p) => !/^(?:\w+\/)?404\/?$/.test(p) && !/\.[a-z0-9]+\/?$/i.test(p))
          .filter((p) => !isRedirect(new URL(`${p}${p === "" || p.endsWith("/") ? "" : "/"}index.html`, dir)))
          .map((p) => new URL(p === "" || p.endsWith("/") ? p : `${p}/`, root).href)
          .sort();
        const xml =
          '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join("\n") +
          "\n</urlset>\n";
        writeFileSync(new URL("sitemap.xml", dir), xml, "utf-8");
        logger.info(`sitemap.xml: ${urls.length} URL`);
      },
    },
  };
}

/**
 * /en/404/index.html → /en/404.html: Cloudflare Pages tìm file 404.html ở thư mục gần nhất, Astro chỉ ghi đúng tên đó ở gốc.
 * Chạy trước sitemap() để trang này không vào sitemap.
 * @returns {import("astro").AstroIntegration}
 */
function nestedNotFound() {
  return {
    name: "jp-nested-404",
    hooks: {
      "astro:build:done": ({ dir }) => {
        const from = new URL("en/404/index.html", dir);
        if (!existsSync(from)) return;
        renameSync(from, new URL("en/404.html", dir));
        rmdirSync(new URL("en/404/", dir));
      },
    },
  };
}

/**
 * CSS của fontsource khai báo mỗi subset 2 bản: woff2 + woff. Mọi trình duyệt còn hỗ trợ đều đọc woff2,
 * nên sau khi build: bỏ `url(...woff) format("woff")` khỏi các file CSS và xóa file .woff không còn ai dùng.
 * CSS font nhẹ hơn khoảng 30%, dist/ nhẹ hơn khoảng một nửa.
 * @returns {import("astro").AstroIntegration}
 */
function fontsWoff2Only() {
  return {
    name: "jp-fonts-woff2-only",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const assets = join(fileURLToPath(dir), "_astro");
        const files = readdirSync(assets);
        const woffRef = /,\s*url\([^)]*?\.woff\)\s*format\(["']?woff["']?\)/g;
        let stripped = 0;
        const cssTexts = [];
        for (const f of files.filter((n) => n.endsWith(".css"))) {
          const path = join(assets, f);
          const css = readFileSync(path, "utf-8");
          const out = css.replace(woffRef, () => (stripped++, ""));
          if (out !== css) writeFileSync(path, out, "utf-8");
          cssTexts.push(out);
        }
        const allCss = cssTexts.join("\n");
        let removed = 0;
        for (const f of files.filter((n) => n.endsWith(".woff"))) {
          if (allCss.includes(f)) continue; // vẫn còn CSS tham chiếu → giữ
          unlinkSync(join(assets, f));
          removed++;
        }
        logger.info(`woff2-only: bỏ ${stripped} tham chiếu .woff, xóa ${removed} file .woff`);
      },
    },
  };
}

/**
 * Audio TTS từ vựng (plan/audio-tu-vung): file sinh trong pipeline ở data/audio/vocab/ (không chép vào public/
 * để khỏi trùng file trong git). Build: copy sang dist/audio/vocab/. Dev: phục vụ trực tiếp từ data/.
 * @returns {import("astro").AstroIntegration}
 */
function vocabAudio() {
  const src = fileURLToPath(new URL("../data/audio/vocab/", import.meta.url));
  return {
    name: "jp-vocab-audio",
    hooks: {
      "astro:server:setup": ({ server }) => {
        const prefix = `${BASE.replace(/\/?$/, "/")}audio/vocab/`;
        server.middlewares.use((req, res, next) => {
          const url = (req.url ?? "").split("?")[0] ?? "";
          if (!url.startsWith(prefix)) return next();
          const name = decodeURIComponent(url.slice(prefix.length));
          const file = join(src, name);
          if (!/^[\w-]+\.mp3$/.test(name) || !existsSync(file)) return next();
          res.setHeader("Content-Type", "audio/mpeg");
          res.setHeader("Content-Length", String(statSync(file).size));
          createReadStream(file).pipe(res);
        });
      },
      "astro:build:done": ({ dir, logger }) => {
        if (!existsSync(src)) {
          logger.warn("không có data/audio/vocab/ — bỏ qua audio");
          return;
        }
        const out = join(fileURLToPath(dir), "audio", "vocab");
        cpSync(src, out, { recursive: true, filter: (p) => !/\.(?!mp3$)[^/\\]+$/.test(p) });
        logger.info(`audio: copy ${readdirSync(out).length} file mp3`);
      },
    },
  };
}

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: "ignore",
  // Tải trước trang đích khi rê chuột/focus vào link nội bộ → chuyển trang gần như tức thì.
  // "hover" (không dùng "viewport"): sidebar có nhiều link, tải hết sẽ tốn băng thông trên mobile.
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  integrations: [nestedNotFound(), sitemap(), fontsWoff2Only(), vocabAudio()],
  vite: {
    plugins: [tailwindcss()],
  },
});
