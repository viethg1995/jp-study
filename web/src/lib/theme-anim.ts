// Animation đổi giao diện (plan/che-do-toi Q7): mặt trời chạy phải → trái (sang Sáng), mặt trăng trái → phải (sang Tối)
// theo vòng cung, kéo theo một "rèm" màu nền của chế độ mới. Rèm che kín thì đổi chế độ, rồi rèm mờ đi để lộ trang mới.
// Hình và rèm CHỈ dùng transform / opacity (card đồ họa tự vẽ, không vẽ lại trang mỗi khung) → không lệch nhau dù
// trang bận (extension, DevTools) hay cửa sổ lớn. Bản cũ dùng View Transitions + clip-path: rèm tụt sau hình trên
// máy vẽ không kịp (user báo 2026-12-10). Trong lúc chạy khóa mọi tương tác.
// Rèm là một khung cảnh (phương án B): trời chuyển màu, sao (đêm) / mây (ngày), núi Phú Sĩ, sóng 青海波 ở đáy, quầng sáng mép rèm.
// Màu: token --color-sun / moon / curtain-* / sky-* / star / cloud / wave-* / fuji-* (tokens.css). CSS: global.css (Q7).

export const THEME_ANIM_MS = 2000; // thời gian hình chạy hết vòng cung (rèm quét kín màn hình)
export const THEME_REVEAL_MS = 350; // rèm mờ đi để lộ trang ở chế độ mới

export interface ArcFrame {
  offset: number; // 0–1 theo thời gian
  x: number; // góc trên trái của hình (px)
  y: number;
  cx: number; // hoành độ tâm hình
  edge: number; // điểm rèm bám theo: mặt trời = tâm; mặt trăng = mép trước (trăng trắng chìm trên nền sáng → luôn nằm trên phần rèm tối)
}

/** Kích thước hình: clamp(64px, 12vw, 128px). */
export function orbSize(vw: number): number {
  return Math.round(Math.min(128, Math.max(64, vw * 0.12)));
}

const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2;

/** Các điểm trên vòng cung (hàm thuần). sun: phải → trái; moon: trái → phải. Hai đầu nằm ngoài màn hình. */
export function arcFrames(kind: "sun" | "moon", vw: number, vh: number, size: number, steps = 32): ArcFrame[] {
  const left = -size; // hình nằm trọn ngoài mép trái
  const right = vw; // hình nằm trọn ngoài mép phải
  const [from, to] = kind === "sun" ? [right, left] : [left, right];
  const low = vh * 0.58 - size / 2; // tung độ hai đầu
  const peak = vh * 0.14 - size / 2; // tung độ đỉnh cung
  return Array.from({ length: steps + 1 }, (_, i) => {
    const offset = i / steps;
    const p = easeInOutSine(offset);
    const x = from + (to - from) * p;
    const y = low - (low - peak) * (1 - (2 * p - 1) ** 2);
    return { offset, x, y, cx: x + size / 2, edge: kind === "sun" ? x + size / 2 : x + size };
  });
}

export interface Curtain {
  width: number; // px
  soft: number; // độ rộng mép mềm (px)
  tx: number[]; // translateX theo từng ArcFrame
}

/** Rèm (hàm thuần): một dải rộng vw + size, mép mềm `soft` = size / 2 nằm ngay sau điểm `edge`.
 *  - moon (rèm tối, quét trái → phải): đặc ở bên trái, mép mềm [edge − soft, edge] → tx = edge − width.
 *  - sun (rèm sáng, quét phải → trái): đặc ở bên phải, mép mềm [edge, edge + soft] → tx = edge.
 *  Hai đầu: rèm nằm ngoài màn hình lúc bắt đầu, phần đặc phủ kín màn hình lúc kết thúc (test kiểm). */
export function curtainFrames(kind: "sun" | "moon", frames: readonly ArcFrame[], vw: number, size: number): Curtain {
  const width = vw + size;
  const soft = size / 2;
  return { width, soft, tx: frames.map((f) => (kind === "moon" ? f.edge - width : f.edge)) };
}

export interface Star {
  x: number; // % bề rộng rèm
  y: number; // % chiều cao
  r: number; // đường kính (px)
  group: 0 | 1 | 2; // 0 đứng yên · 1, 2: hai nhóm nhấp nháy lệch pha
}
export interface Cloud {
  x: number; // %
  y: number; // %
  s: number; // hệ số cỡ
}

/** Số ngẫu nhiên có hạt giống (mulberry32) → khung cảnh lần nào cũng giống nhau, test được. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sao rải trên nửa trên của trời đêm (y 3–58%), khoảng 1/3 đứng yên, còn lại chia 2 nhóm nhấp nháy. */
export function starField(count = 40, seed = 7): Star[] {
  const rnd = seeded(seed);
  return Array.from({ length: count }, (_, i) => ({
    x: Math.round(rnd() * 1000) / 10,
    y: Math.round((3 + rnd() * 55) * 10) / 10,
    r: rnd() < 0.15 ? 3 : rnd() < 0.5 ? 2 : 1.5,
    group: (i % 3) as 0 | 1 | 2,
  }));
}

/** Mây trên trời ngày (x 0–88%, y 8–42%), cỡ 0,7–1,3; chia đều theo bề rộng để không dồn một chỗ. */
export function cloudField(count = 6, seed = 11): Cloud[] {
  const rnd = seeded(seed);
  const band = 88 / count;
  return Array.from({ length: count }, (_, i) => ({
    x: Math.round((i * band + rnd() * band * 0.7) * 10) / 10,
    y: Math.round((8 + rnd() * 34) * 10) / 10,
    s: Math.round((0.7 + rnd() * 0.6) * 100) / 100,
  }));
}

export interface FujiBox {
  left: number; // px, tính trong rèm
  width: number;
  height: number;
}

/** Tỉ lệ ngang / cao của hình núi (viewBox 260 × 100). */
export const FUJI_ASPECT = 2.6;

/** Vị trí núi Phú Sĩ trong rèm (hàm thuần): đứng ở đáy, nằm GIỮA màn hình lúc rèm phủ kín (rèm tối dừng ở tx = 0,
 *  rèm sáng ở tx = −size/2 — xem curtainFrames). Chiều cao lấy nhỏ nhất của:
 *  - 38% màn hình;
 *  - bề rộng 1,7 × vw (màn hẹp: núi rộng hơn màn hình, hai chân núi tràn ra ngoài — nếu ép ≤ vw thì núi quá thấp, chìm
 *    sau sóng ở 375px);
 *  - đủ thấp để đỉnh núi ở dưới điểm thấp nhất của hình (hai đầu vòng cung, 58% + size/2) → hình không chạm núi
 *    (màn thấp như điện thoại xoay ngang: núi nhỏ lại). Test kiểm từng bước. */
export function fujiLayout(kind: "sun" | "moon", vw: number, vh: number, size: number): FujiBox {
  const clearance = vh - (vh * 0.58 + size / 2) - 8;
  const height = Math.round(Math.max(0, Math.min(vh * 0.38, (vw * 1.7) / FUJI_ASPECT, clearance)));
  const width = Math.round(height * FUJI_ASPECT);
  const center = vw / 2 + (kind === "sun" ? size / 2 : 0);
  return { left: Math.round(center - width / 2), width, height };
}

// Núi Phú Sĩ tự vẽ (phẳng, 2 tông + chóp tuyết răng cưa). Màu qua token --color-fuji-* (đặt theo đêm / ngày bằng CSS).
const FUJI_SVG =
  '<svg viewBox="0 0 260 100" preserveAspectRatio="none" aria-hidden="true">' +
  '<defs><linearGradient id="theme-fuji-body" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0" style="stop-color:var(--fuji-top)"/><stop offset="1" style="stop-color:var(--fuji-base)"/></linearGradient></defs>' +
  '<path d="M0 100C58 90 92 50 111 17Q130 13 149 17C168 50 202 90 260 100Z" fill="url(#theme-fuji-body)"/>' +
  '<path d="M111 17Q130 13 149 17C155 28 161 37 167 45L159 41L152 49L144 40L136 50L128 41L120 49L112 42L101 46C105 36 108 26 111 17Z" style="fill:var(--fuji-snow)"/>' +
  "</svg>";

/** HTML khung cảnh bên trong rèm (tĩnh — trình duyệt vẽ một lần). Lớp từ sau ra trước: sao / mây → núi → sóng → quầng sáng. */
export function curtainScene(kind: "sun" | "moon", fuji: FujiBox = fujiLayout(kind, 1366, 900, orbSize(1366))): string {
  const glow = '<div class="theme-edge-glow"></div>';
  const waves = '<div class="theme-waves"></div>';
  const mountain = `<div class="theme-fuji" style="left:${fuji.left}px;width:${fuji.width}px;height:${fuji.height}px">${FUJI_SVG}</div>`;
  if (kind === "sun") {
    const clouds = cloudField()
      .map((c) => `<i class="theme-cloud" style="left:${c.x}%;top:${c.y}%;--s:${c.s}"></i>`)
      .join("");
    return clouds + mountain + waves + glow;
  }
  const stars = starField();
  const group = (g: number): string =>
    stars
      .filter((st) => st.group === g)
      .map((st) => `<i class="theme-star" style="left:${st.x}%;top:${st.y}%;width:${st.r}px;height:${st.r}px"></i>`)
      .join("");
  return (
    `<div class="theme-stars">${group(0)}</div>` +
    `<div class="theme-stars theme-stars-a">${group(1)}</div>` +
    `<div class="theme-stars theme-stars-b">${group(2)}</div>` +
    mountain +
    waves +
    glow
  );
}

export function prefersReducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const SUN_SVG =
  '<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="var(--color-sun)" stroke-width="6" stroke-linecap="round">' +
  '<path d="M50 6v12M50 82v12M6 50h12M82 50h12M18.9 18.9l8.5 8.5M72.6 72.6l8.5 8.5M18.9 81.1l8.5-8.5M72.6 27.4l8.5-8.5"/></g>' +
  '<circle cx="50" cy="50" r="22" fill="var(--color-sun)"/></svg>';
const MOON_SVG =
  '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M60 12a40 40 0 1 0 28 62A34 34 0 0 1 60 12z" fill="var(--color-moon)"/>' +
  '<circle cx="38" cy="58" r="6" fill="var(--color-moon-shade)"/><circle cx="52" cy="76" r="4" fill="var(--color-moon-shade)"/>' +
  '<circle cx="30" cy="38" r="3.5" fill="var(--color-moon-shade)"/></svg>';

const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));

let running = false;

/** Chạy animation sang `to`; `commit` áp + lưu chế độ mới (gọi đúng một lần). Đang chạy → bỏ qua lần bấm mới. */
export async function playThemeChange(to: "light" | "dark", commit: () => void): Promise<void> {
  if (running) return;
  running = true;
  const kind = to === "light" ? "sun" : "moon";
  const root = document.documentElement;
  const vw = root.clientWidth;
  const vh = innerHeight;
  const size = orbSize(vw);
  const frames = arcFrames(kind, vw, vh, size);
  const curtain = curtainFrames(kind, frames, vw, size);
  const timing: KeyframeAnimationOptions = { duration: THEME_ANIM_MS, easing: "linear", fill: "forwards" };

  // Lớp phủ (chặn bấm) chứa rèm + hình; hình nằm trên rèm
  const layer = document.createElement("div");
  layer.className = "theme-anim-layer";
  layer.dataset.themeAnim = kind;
  const veil = document.createElement("div");
  veil.className = `theme-curtain theme-curtain-${kind === "sun" ? "light" : "dark"}`;
  veil.style.width = `${curtain.width}px`;
  veil.style.setProperty("--soft", `${curtain.soft}px`);
  veil.style.transform = `translateX(${curtain.tx[0]}px)`;
  veil.innerHTML = curtainScene(kind, fujiLayout(kind, vw, vh, size));
  const orb = document.createElement("div");
  orb.className = `theme-orb theme-orb-${kind}`;
  orb.style.width = orb.style.height = `${size}px`;
  orb.style.transform = `translate(${frames[0].x}px, ${frames[0].y}px)`;
  orb.innerHTML = kind === "sun" ? SUN_SVG : MOON_SVG;
  layer.append(veil, orb);

  // Khóa tương tác: inert mọi thứ khác trong body + chặn phím / cuộn
  const locked = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.inert);
  const block = (e: Event): void => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  (document.activeElement as HTMLElement | null)?.blur();
  document.body.append(layer);
  for (const el of locked) el.inert = true;
  addEventListener("keydown", block, true);
  addEventListener("wheel", block, { capture: true, passive: false });
  addEventListener("touchmove", block, { capture: true, passive: false });

  let committed = false;
  const doCommit = (): void => {
    if (committed) return;
    committed = true;
    commit();
  };
  const cleanup = (): void => {
    doCommit();
    for (const el of locked) el.inert = false;
    removeEventListener("keydown", block, true);
    removeEventListener("wheel", block, true);
    removeEventListener("touchmove", block, true);
    layer.remove();
    running = false;
  };
  const safety = setTimeout(cleanup, THEME_ANIM_MS + THEME_REVEAL_MS + 1500); // dự phòng: animation lỗi vẫn mở khóa

  try {
    // Cùng bộ điểm, cùng nhịp tuyến tính, tạo trong cùng một lượt (trình duyệt cho bắt đầu cùng khung hình) → rèm
    // luôn bám đúng hình. Không gán startTime: lúc này còn null, gán vào làm animation đứng yên.
    const orbAnim = orb.animate(
      frames.map((f) => ({ offset: f.offset, transform: `translate(${f.x}px, ${f.y}px)` })),
      timing,
    );
    const veilAnim = veil.animate(
      frames.map((f, i) => ({ offset: f.offset, transform: `translateX(${curtain.tx[i]}px)` })),
      timing,
    );
    await Promise.all([orbAnim.finished, veilAnim.finished]);
    // Rèm đã phủ kín → đổi chế độ bên dưới (không ai thấy), chờ trình duyệt vẽ xong rồi mờ rèm đi
    doCommit();
    await nextFrame();
    await nextFrame();
    await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: THEME_REVEAL_MS, easing: "ease-out", fill: "forwards" })
      .finished;
  } catch {
    // bỏ qua: cleanup vẫn áp chế độ mới
  } finally {
    clearTimeout(safety);
    if (running) cleanup();
  }
}
