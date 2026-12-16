// Quay game "Phi thuyền" từng khung hình: đồng hồ giả tiến đúng 1/30 s rồi mới chụp → mượt 30 fps dù máy vẽ chậm.
// Chạy qua make-video.sh (script đó đặt các biến REC_*).
import { mkdirSync } from "node:fs";
import { expect, test } from "../../../../web/node_modules/@playwright/test/index.mjs";
import { hvKeys, typingKeys } from "../../../../web/src/lib/game/ship/deck";
import type { Deck, QuizItem } from "../../../../web/src/lib/quiz/types";

const env = (key: string, fallback: string): string => process.env[key] || fallback;
const W = Number(env("REC_W", "540"));
const H = Number(env("REC_H", "960"));
const DSF = Number(env("REC_DSF", "2"));
const DIR = env("REC_DIR", "");
const URL_PATH = env("REC_URL", "");
const MAX_FRAMES = Number(env("REC_MAX", "3000"));
/** Quay thử: dừng ở REC_MAX khung, không đòi tới màn tổng kết. */
const PREVIEW = process.env.REC_PREVIEW === "1";
const FPS = 30;
const DT = 1000 / FPS;
const TAIL = 110;

test("record", async ({ browser }) => {
  test.setTimeout(3 * 60 * 60_000);
  expect(DIR, "thiếu REC_DIR").not.toBe("");
  expect(URL_PATH, "thiếu REC_URL").not.toBe("");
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

  // Đáp án lấy từ chính các file deck mà trang tải về, nên dùng được cho mọi bài / chế độ gõ.
  const items = new Map<string, QuizItem>();
  page.on("response", async (res) => {
    if (!/\/quiz\/[^/]+\.json(\?|$)/.test(res.url()) || !res.ok()) return;
    const deck = (await res.json().catch(() => null)) as Deck | null;
    for (const it of deck?.items ?? []) items.set(it.id, it);
  });

  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Animation.enable");
  await page.clock.install();

  let frame = 0;
  const t0 = Date.now();
  /** Cho game + CSS chạy đúng n khung (1/30 s mỗi khung), chụp từng khung. */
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

  await page.goto(URL_PATH);
  await expect(page.locator('[data-ship][data-ready="1"]')).toBeAttached();
  // install() vẫn để giờ giả trôi theo giờ thật → phải pauseAt, từ đây chỉ tiến bằng runFor.
  await page.clock.pauseAt(new Date(Date.now() + 2000));
  await step(36);

  // Cuộn tới bảng chọn theo từng khung; smooth scroll của trình duyệt chạy theo giờ thật nên không dùng.
  const dy = await page.locator("[data-ship]").evaluate((e) => {
    const r = e.getBoundingClientRect();
    return Math.max(0, r.top + r.height / 2 - innerHeight / 2);
  });
  const ease = (k: number): number => 0.5 - Math.cos(Math.PI * k) / 2;
  const SCROLL = 24;
  for (let i = 1; i <= SCROLL; i++) {
    await scrollNow(dy * (ease(i / SCROLL) - ease((i - 1) / SCROLL)));
    await step(1);
  }
  await step(30);

  // Đổi thử sang chế độ khác rồi quay lại chế độ trong URL, cho người xem thấy có nhiều chế độ.
  const modes = page.locator('input[name="ship-mode"]:not([disabled])');
  const current = await page.locator('input[name="ship-mode"]:checked').getAttribute("value");
  const values = await modes.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  const other = values.find((v) => v !== current);
  for (const v of other ? [other, current] : []) {
    const label = page.locator(`label:has(input[name="ship-mode"][value="${v}"])`);
    await label.hover();
    await step(14);
    await label.click();
    await step(20);
  }

  const start = page.locator('[data-act="start"]');
  await start.evaluate((e) => {
    const r = e.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) scrollBy({ top: r.bottom - innerHeight + 24, behavior: "instant" as ScrollBehavior });
  });
  await start.hover();
  await step(24);
  await start.click();
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
  // Chưa có cảnh 3D mà đã quay thì nửa đầu video chỉ có giao diện trơn.
  await expect(page.locator("[data-ship].is-3d"), "cảnh 3D không hiện").toBeAttached({ timeout: 120_000 });
  await step(60);

  const summary = page.locator('[data-screen="summary"]');
  const input = page.locator("#ship-input");
  while (!(await summary.isVisible()) && frame < MAX_FRAMES - (PREVIEW ? 0 : TAIL)) {
    let id: string | null = null;
    if (await page.locator("[data-boss]").isVisible()) id = await page.locator("[data-boss-label]").getAttribute("data-q");
    else if ((await page.locator(".ship-rock[data-uid]").count()) > 0)
      id = await page.locator(".ship-rock[data-uid]").first().getAttribute("data-q");
    const it = id ? items.get(id) : undefined;
    const key = it ? (it.kind === "k-hv" ? hvKeys(it) : typingKeys(it))[0] : undefined;
    if (!key) {
      await step(3);
      continue;
    }
    await step(14); // người xem kịp đọc từ
    for (const ch of key) {
      await input.press(ch).catch(() => input.pressSequentially(ch));
      await step(4);
    }
    await input.press("Enter").catch(() => {});
    await step(10);
  }

  if (!PREVIEW) {
    await expect(summary, `hết ${MAX_FRAMES} khung mà chưa tới màn tổng kết`).toBeVisible();
    await expect(page.locator("[data-sum-stars]"), "phi thuyền bị hạ, video không có cảnh thắng").toHaveAttribute("aria-label", /^[1-3] sao$/);
    await step(TAIL);
  }
  expect(errors, "trang có lỗi JS khi quay").toEqual([]);
  console.log(`REC XONG ${frame} khung = ${(frame / FPS).toFixed(1)} s video, mất ${((Date.now() - t0) / 60000).toFixed(1)} phút`);
  await ctx.close();
});
