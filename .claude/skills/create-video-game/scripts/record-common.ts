// Phần dùng chung của các bộ quay từng khung hình (record*.spec.ts): đọc biến REC_*, mở trang với đồng hồ giả,
// step() cho game + CSS chạy đúng n khung 1/30 s rồi chụp từng khung. Chạy qua make-video.sh.
import { mkdirSync } from "node:fs";
import type { Browser, BrowserContext, Locator, Page } from "../../../../web/node_modules/@playwright/test/index.mjs";

const env = (key: string, fallback: string): string => process.env[key] || fallback;
export const W = Number(env("REC_W", "540"));
export const H = Number(env("REC_H", "960"));
const DSF = Number(env("REC_DSF", "2"));
export const DIR = env("REC_DIR", "");
export const URL_PATH = env("REC_URL", "");
export const MAX_FRAMES = Number(env("REC_MAX", "3000"));
/** Quay thử: dừng ở REC_MAX khung, không đòi tới màn tổng kết. */
export const PREVIEW = process.env.REC_PREVIEW === "1";
export const FPS = 30;
const DT = 1000 / FPS;
/** Số khung giữ lại ở màn tổng kết cuối video. */
export const TAIL = 110;

export interface Recorder {
  ctx: BrowserContext;
  page: Page;
  errors: string[];
  /** Số khung đã chụp. */
  frames: () => number;
  /** Cho game + CSS chạy đúng n khung (1/30 s mỗi khung), chụp từng khung. */
  step: (n?: number) => Promise<void>;
  /** Cuộn tức thì (smooth scroll của trình duyệt chạy theo giờ thật nên không dùng). */
  scrollNow: (dy: number) => Promise<void>;
  /** Cuộn êm tới giữa phần tử trong `n` khung. */
  scrollTo: (target: Locator, n?: number) => Promise<void>;
  /** Cho đồng hồ giả chạy (không chụp) tới khi `ok()` đúng — dùng lúc chờ tải, tránh đoạn đứng hình dài trong video. */
  advanceUntil: (ok: () => Promise<boolean>, what: string, limitMs?: number) => Promise<void>;
  done: () => void;
}

export async function openRecorder(browser: Browser): Promise<Recorder> {
  if (!DIR || !URL_PATH) throw new Error("thiếu REC_DIR / REC_URL (chạy qua make-video.sh)");
  mkdirSync(DIR, { recursive: true });
  const ctx = await browser.newContext({
    baseURL: `http://localhost:${env("REC_PORT", "")}/`,
    viewport: { width: W, height: H },
    deviceScaleFactor: DSF,
    colorScheme: "dark",
    reducedMotion: "no-preference",
    hasTouch: W < 600,
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Animation.enable");
  await page.clock.install();

  let frame = 0;
  const t0 = Date.now();
  async function step(n = 1): Promise<void> {
    for (let i = 0; i < n && frame < MAX_FRAMES; i++) {
      await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
      await new Promise((r) => setTimeout(r, DT));
      await cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
      await page.clock.runFor(DT);
      await page.screenshot({ path: `${DIR}/${String(frame).padStart(5, "0")}.jpg`, type: "jpeg", quality: 92 });
      frame++;
      if (frame % 300 === 0) console.log(`REC ${frame} khung (${((Date.now() - t0) / 1000).toFixed(0)} s thật)`);
    }
  }
  const scrollNow = (dy: number): Promise<void> =>
    page.evaluate((d) => scrollBy({ top: d, behavior: "instant" as ScrollBehavior }), dy);
  async function scrollTo(target: Locator, n = 24): Promise<void> {
    const dy = await target.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return Math.max(0, r.top + r.height / 2 - innerHeight / 2);
    });
    const ease = (k: number): number => 0.5 - Math.cos(Math.PI * k) / 2;
    for (let i = 1; i <= n; i++) {
      await scrollNow(dy * (ease(i / n) - ease((i - 1) / n)));
      await step(1);
    }
  }
  async function advanceUntil(ok: () => Promise<boolean>, what: string, limitMs = 120_000): Promise<void> {
    const end = Date.now() + limitMs;
    while (!(await ok())) {
      if (Date.now() > end) throw new Error(`hết giờ chờ: ${what}`);
      await page.clock.runFor(DT);
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  const done = (): void =>
    console.log(`REC XONG ${frame} khung = ${(frame / FPS).toFixed(1)} s video, mất ${((Date.now() - t0) / 60000).toFixed(1)} phút`);
  return { ctx, page, errors, frames: () => frame, step, scrollNow, scrollTo, advanceUntil, done };
}

/** Rê chuột tới rồi bấm, có vài khung cho người xem thấy hiệu ứng hover. */
export async function hoverClick(rec: Recorder, target: Locator, before = 14, after = 20): Promise<void> {
  await target.hover();
  await rec.step(before);
  await target.click();
  await rec.step(after);
}
