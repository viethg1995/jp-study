// Cảnh Canvas 2D của Bẻ ghi đường ray (plan/be-ghi-duong-ray Q3): nhìn từ trên xuống, tàu đứng yên, đường ray trôi.
// Luôn có — là bản chính ở Q3 và dự phòng của cảnh 3D (Q4). Màu lấy từ token --color-rail-* nên tự theo sáng / tối.
import { reducedMotion } from "../common/env.ts";
import { branchX, BUFFER_AT, FAN_LEN, PASS_LEN, type RailScene, RUN_LEN, type SceneOptions, spreadOf, TRAIN_Y } from "./scene-types.ts";
import { ARRIVE_MS, type Branch, PASS_MS } from "./session.ts";

const COLORS = ["ground", "ground-alt", "tree", "tree-dark", "ballast", "tie", "steel", "train", "train-roof", "train-trim", "lamp", "platform", "roof"] as const;
type ColorName = (typeof COLORS)[number];
const CONFETTI: readonly ColorName[] = ["train", "train-trim", "roof", "tree"];

interface Pt {
  x: number;
  y: number;
}
interface Segment {
  x: number;
  /** Đầu đoạn và vị trí ghi (y giảm về phía trước). */
  y0: number;
  sw: number;
  spread: number;
  taken: Branch | null;
  decided: boolean;
}
interface Puff extends Pt {
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  color: ColorName | "smoke";
}
type Motion = { kind: "run" } | { kind: "pass" | "derail" | "arrive"; t: number; branch: Branch | null; from: Pt; hit: boolean };

const BRANCHES: readonly Branch[] = [0, 1, 2];
const CAR_LEN = 0.12;
const CAR_W = 0.056;
const CAR_GAP = 0.016;
const CARS = 3;
const DERAIL_MS = 450;
const ARRIVE_LEN = 0.9;
const CELL = 0.17;
/** Trật ray: khung nhìn lùi xuống để bảng lời giải không che tàu. Màn dọc (điện thoại) bảng cao hơn
 *  so với khung → đẩy tàu lên cao hơn nữa. */
const DERAIL_Y = 0.45;
const DERAIL_Y_PORTRAIT = 0.28;

const hash = (i: number, j: number): number => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const easeOut = (t: number): number => 1 - (1 - t) ** 2;

export function createRail2D(container: HTMLElement, opts: SceneOptions): RailScene {
  const canvas = document.createElement("canvas");
  canvas.className = "rail-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.append(canvas);
  const ctx = canvas.getContext("2d")!;
  const calm = reducedMotion();

  let W = 1, H = 1, dpr = 1;
  let color = {} as Record<ColorName, string>;
  let primary = "";
  let dark = false;
  const readColors = (): void => {
    const cs = getComputedStyle(document.documentElement);
    for (const c of COLORS) color[c] = cs.getPropertyValue(`--color-rail-${c}`).trim();
    primary = cs.getPropertyValue("--color-primary").trim();
    dark = document.documentElement.dataset.theme === "dark";
  };

  let segs: Segment[] = [];
  let pos: Pt = { x: 0, y: 0 };
  /** Vệt đường đã đi (mới nhất ở cuối) để các toa bám theo. */
  let trail: Pt[] = [];
  let motion: Motion = { kind: "run" };
  let puffs: Puff[] = [];
  let shake = 0;
  let glow = 0;
  let glowBranch: Branch = 1;
  let smokeIn = 0;
  let station: Pt | null = null;
  /** Vị trí đầu tàu trên màn hình hiện tại. */
  let anchor = TRAIN_Y;

  const seg = (): Segment => segs.at(-1)!;
  const addSegment = (from: Pt): void => {
    segs.push({ x: from.x, y0: from.y, sw: from.y - RUN_LEN, spread: spreadOf(W, H), taken: null, decided: false });
    if (segs.length > 3) segs.shift();
  };
  const at = (g: Segment, branch: Branch, s: number): Pt => ({ x: g.x + branchX(branch, s, g.spread), y: g.sw - s });

  function reset(): void {
    segs = [];
    pos = { x: 0, y: 0 };
    trail = [{ x: 0, y: 2 }, pos];
    motion = { kind: "run" };
    puffs = [];
    shake = 0;
    glow = 0;
    station = null;
    anchor = TRAIN_Y;
    addSegment(pos);
    draw(0);
  }

  function moveTo(p: Pt): void {
    const last = trail.at(-1)!;
    if (Math.hypot(p.x - last.x, p.y - last.y) > 0.004) trail.push(p);
    if (trail.length > 600) trail.splice(0, 200);
    pos = p;
  }
  /** Đi dọc nhánh từng bước nhỏ để các toa bám đúng đường cong dù khung hình thưa. */
  function follow(g: Segment, branch: Branch, s: number): void {
    const done = g.sw - pos.y;
    for (let d = done + 0.02; d < s; d += 0.02) moveTo(at(g, branch, d));
    moveTo(at(g, branch, s));
  }

  // ---------------------------------------------------------------- cập nhật
  function step(dt: number): void {
    const st = opts.state();
    const g = seg();
    const ms = dt * 1000;
    if (motion.kind === "run") {
      moveTo({ x: g.x, y: g.y0 - RUN_LEN * st.progress });
    } else if (motion.kind === "pass") {
      motion.t = Math.min(1, motion.t + ms / PASS_MS);
      follow(g, motion.branch!, PASS_LEN * motion.t);
    } else if (motion.kind === "derail") {
      motion.t = Math.min(1, motion.t + ms / DERAIL_MS);
      if (motion.branch !== null) follow(g, motion.branch, (BUFFER_AT - 0.03) * motion.t);
      if (motion.t >= 1 && !motion.hit) {
        motion.hit = true;
        if (!calm) {
          if (motion.branch !== null) shake = 1;
          for (let i = 0; i < 18; i++) puff(pos.x, pos.y - 0.02, 0.5, "smoke");
        }
      }
    } else {
      motion.t = Math.min(1, motion.t + ms / ARRIVE_MS);
      moveTo({ x: motion.from.x, y: motion.from.y - ARRIVE_LEN * easeOut(motion.t) });
      if (motion.t > 0.55 && !motion.hit) {
        motion.hit = true;
        if (!calm) for (let i = 0; i < 70; i++) puff(pos.x + (Math.random() - 0.5) * 0.5, pos.y - 0.1, 0.9, CONFETTI[i % CONFETTI.length]!);
      }
    }
    if (st.selected !== null && motion.kind === "run") glowBranch = st.selected;
    const want = st.selected !== null && motion.kind === "run" ? 1 : 0;
    glow += (want - glow) * Math.min(1, dt * 12);
    const derailY = H > W ? DERAIL_Y_PORTRAIT : DERAIL_Y;
    anchor += ((motion.kind === "derail" ? derailY : TRAIN_Y) - anchor) * Math.min(1, dt * 5);
    shake = Math.max(0, shake - dt * 3);

    const moving = motion.kind !== "derail" && !(motion.kind === "arrive" && motion.t > 0.8);
    smokeIn -= dt;
    if (moving && !calm && smokeIn <= 0) {
      smokeIn = 0.16;
      puff(pos.x, pos.y + 0.02, 0.08, "smoke");
    }
    for (const p of puffs) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.color === "smoke") p.r += dt * 0.03;
      else p.vy += dt * 0.5;
    }
    puffs = puffs.filter((p) => p.life > 0);
  }

  function puff(x: number, y: number, speed: number, c: Puff["color"]): void {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const max = c === "smoke" ? 0.9 : 1.6;
    puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (c === "smoke" ? 0 : 0.3), r: c === "smoke" ? 0.012 : 0.008, life: max, max, color: c });
  }

  // ---------------------------------------------------------------- vẽ
  const sx = (x: number): number => W / 2 + (x - pos.x) * H;
  const sy = (y: number): number => (anchor + y - pos.y) * H;

  /** Có đường ray (kể cả đường sắp tới) gần điểm này → không đặt cây. */
  const nearTrack = (x: number, y: number): boolean =>
    segs.some((g) => {
      const m = 0.13;
      if (y > g.sw && y < g.y0 + 0.5 && Math.abs(x - g.x) < m) return true;
      const s = g.sw - y;
      return s >= -0.05 && s < 1.5 && BRANCHES.some((b) => Math.abs(x - g.x - branchX(b, s, g.spread)) < m);
    }) || (station !== null && Math.abs(x - station.x) < 0.45 && Math.abs(y - station.y) < 0.6);

  function ground(): void {
    ctx.fillStyle = color.ground;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = color["ground-alt"];
    const top = pos.y - anchor;
    for (let k = Math.floor(top / 0.25); k * 0.25 < top + 1; k++) if (k % 2 === 0) ctx.fillRect(0, sy(k * 0.25), W, 0.25 * H + 1);
  }

  function trees(): void {
    const half = W / H / 2 + CELL;
    const top = pos.y - anchor;
    for (let j = Math.floor(top / CELL) - 1; j * CELL < top + 1 + CELL; j++)
      for (let i = Math.floor((pos.x - half) / CELL); i * CELL < pos.x + half; i++) {
        const h = hash(i, j);
        if (h > 0.5) continue;
        const x = (i + 0.2 + 0.6 * hash(i + 9, j)) * CELL, y = (j + 0.2 + 0.6 * hash(i, j + 9)) * CELL;
        if (nearTrack(x, y)) continue;
        const X = sx(x), Y = sy(y);
        if (h < 0.05) {
          // nhà nhỏ: mái hai màu
          const w = 0.075 * H, d = 0.055 * H;
          ctx.fillStyle = color["tree-dark"];
          ctx.globalAlpha = 0.35;
          ctx.fillRect(X - w / 2 + 4, Y - d / 2 + 5, w, d);
          ctx.globalAlpha = 1;
          ctx.fillStyle = color.roof;
          ctx.fillRect(X - w / 2, Y - d / 2, w, d);
          ctx.fillStyle = dark ? color.lamp : color["train-roof"];
          ctx.globalAlpha = 0.35;
          ctx.fillRect(X - w / 2, Y - d / 2, w, d / 2);
          ctx.globalAlpha = 1;
          continue;
        }
        const r = (0.02 + 0.022 * hash(i + 3, j + 5)) * H;
        ctx.fillStyle = color["tree-dark"];
        ctx.beginPath();
        ctx.arc(X + r * 0.2, Y + r * 0.25, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color.tree;
        ctx.beginPath();
        ctx.arc(X, Y, r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
  }

  const line = (pts: readonly Pt[], off = 0): void => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const X = sx(p.x - ((b.y - a.y) / len) * off), Y = sy(p.y + ((b.x - a.x) / len) * off);
      if (i === 0) ctx.moveTo(X, Y);
      else ctx.lineTo(X, Y);
    });
  };
  const branchPts = (g: Segment, b: Branch, to: number): Pt[] => Array.from({ length: 25 }, (_, i) => at(g, b, (to * i) / 24));

  function tracks(): void {
    const paths: Pt[][] = [];
    const buffers: Pt[] = [];
    for (const g of segs) {
      paths.push([{ x: g.x, y: g.y0 + (g === segs[0] ? 1.5 : 0.1) }, { x: g.x, y: g.sw }]);
      for (const b of BRANCHES) {
        const dead = g.decided && (g.taken !== b || motion.kind === "derail") && !(g.taken === null && b === 1);
        if (dead) buffers.push(at(g, b, BUFFER_AT));
        paths.push(branchPts(g, b, dead ? BUFFER_AT : FAN_LEN));
        // nhánh thông: kéo thẳng tới ngoài khung hình
        if (!dead) paths.push([at(g, b, FAN_LEN), at(g, b, 2)]);
      }
    }
    if (motion.kind === "arrive") paths.push([motion.from, { x: motion.from.x, y: motion.from.y - 3 }]);
    ctx.lineJoin = "round";
    ctx.strokeStyle = color.ballast;
    ctx.lineWidth = 0.092 * H;
    for (const p of paths) line(p), ctx.stroke();
    ctx.strokeStyle = color.tie;
    ctx.lineWidth = 0.066 * H;
    ctx.setLineDash([0.011 * H, 0.021 * H]);
    for (const p of paths) line(p), ctx.stroke();
    ctx.setLineDash([]);
    if (glow > 0.02) {
      // nhánh đang chọn sáng lên từ ghi
      const g = seg();
      ctx.save();
      ctx.globalAlpha = 0.75 * glow;
      ctx.strokeStyle = primary;
      ctx.lineWidth = 0.022 * H;
      ctx.lineCap = "round";
      line([{ x: g.x, y: g.sw + 0.12 }, ...branchPts(g, glowBranch, 0.9)]);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = color.steel;
    ctx.lineWidth = Math.max(2, 0.006 * H);
    for (const p of paths) for (const off of [-0.021, 0.021]) line(p, off), ctx.stroke();
    for (const b of buffers) {
      const w = 0.085 * H, h = 0.018 * H;
      ctx.fillStyle = color["train-trim"];
      ctx.fillRect(sx(b.x) - w / 2, sy(b.y) - h / 2, w, h);
      ctx.fillStyle = color.steel;
      for (let k = 0; k < 4; k++) ctx.fillRect(sx(b.x) - w / 2 + (k * w) / 4, sy(b.y) - h / 2, w / 8, h);
    }
    // cần ghi: tròn nhỏ cạnh đường, kim chỉ nhánh đang chọn
    const g = seg();
    if (motion.kind === "run") {
      const X = sx(g.x + 0.085), Y = sy(g.sw + 0.06), r = 0.024 * H;
      ctx.fillStyle = color["train-roof"];
      ctx.strokeStyle = color.steel;
      ctx.beginPath();
      ctx.arc(X, Y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const a = glow > 0.02 ? (glowBranch - 1) * 0.8 * glow : 0;
      ctx.strokeStyle = glow > 0.5 ? primary : color.steel;
      ctx.lineWidth = Math.max(3, 0.008 * H);
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.lineTo(X + Math.sin(a) * r * 1.5, Y - Math.cos(a) * r * 1.5);
      ctx.stroke();
    }
  }

  function drawStation(): void {
    if (!station) return;
    const w = 0.2 * H, h = 0.75 * H;
    const X = sx(station.x + 0.07), Y = sy(station.y) - h / 2;
    ctx.fillStyle = color.platform;
    ctx.fillRect(X, Y, w, h);
    ctx.fillStyle = color["train-trim"];
    ctx.fillRect(X + 0.008 * H, Y, 0.008 * H, h);
    ctx.fillStyle = color.roof;
    ctx.fillRect(X + 0.05 * H, Y + h * 0.18, w * 0.65, h * 0.64);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = color["train-roof"];
    ctx.fillRect(X + 0.05 * H, Y + h * 0.18, w * 0.32, h * 0.64);
    ctx.globalAlpha = 1;
  }

  /** Điểm và hướng trên vệt, cách đầu tàu `dist`. */
  function behind(dist: number): { p: Pt; a: number } {
    let left = dist;
    for (let i = trail.length - 1; i > 0; i--) {
      const a = trail[i]!, b = trail[i - 1]!;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d >= left && d > 0) {
        const t = left / d;
        return { p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, a: Math.atan2(a.x - b.x, b.y - a.y) };
      }
      left -= d;
    }
    return { p: trail[0]!, a: 0 };
  }

  function train(): void {
    for (let i = CARS - 1; i >= 0; i--) {
      const from = i * (CAR_LEN + CAR_GAP);
      const f = behind(from + CAR_LEN * 0.15).p, r = behind(from + CAR_LEN * 0.85).p;
      const a = Math.atan2(f.x - r.x, r.y - f.y);
      const L = CAR_LEN * H, w = CAR_W * H;
      ctx.save();
      ctx.translate((sx(f.x) + sx(r.x)) / 2, (sy(f.y) + sy(r.y)) / 2);
      ctx.rotate(a);
      if (i === 0 && dark) {
        // đèn pha ban đêm
        const beam = ctx.createLinearGradient(0, -L / 2, 0, -L / 2 - 0.4 * H);
        beam.addColorStop(0, color.lamp);
        beam.addColorStop(1, "transparent");
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-w * 0.3, -L / 2);
        ctx.lineTo(-w * 1.8, -L / 2 - 0.4 * H);
        ctx.lineTo(w * 1.8, -L / 2 - 0.4 * H);
        ctx.lineTo(w * 0.3, -L / 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = color["tree-dark"];
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 4, -L / 2 + 5, w, L, w * 0.2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color.train;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -L / 2, w, L, i === 0 ? [w * 0.48, w * 0.48, w * 0.15, w * 0.15] : w * 0.15);
      ctx.fill();
      ctx.fillStyle = color["train-roof"];
      ctx.beginPath();
      ctx.roundRect(-w * 0.32, -L / 2 + (i === 0 ? L * 0.3 : L * 0.1), w * 0.64, i === 0 ? L * 0.6 : L * 0.8, w * 0.12);
      ctx.fill();
      ctx.fillStyle = color["train-trim"];
      if (i === 0) {
        ctx.fillRect(-w * 0.32, -L / 2 + L * 0.3, w * 0.64, L * 0.07);
        ctx.fillStyle = color.lamp;
        for (const k of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(k * w * 0.24, -L / 2 + L * 0.12, w * 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      } else ctx.fillRect(-w * 0.32, -L * 0.035, w * 0.64, L * 0.07);
      ctx.restore();
    }
  }

  function particles(): void {
    for (const p of puffs) {
      ctx.globalAlpha = (p.life / p.max) * (p.color === "smoke" ? 0.45 : 1);
      ctx.fillStyle = p.color === "smoke" ? color["train-roof"] : color[p.color];
      if (p.color === "smoke") {
        ctx.beginPath();
        ctx.arc(sx(p.x), sy(p.y), p.r * H, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(sx(p.x), sy(p.y), p.r * H * 1.6, p.r * H);
    }
    ctx.globalAlpha = 1;
  }

  function draw(dt: number): void {
    if (segs.length === 0) return;
    if (dt > 0) step(dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ground();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 12, (Math.random() - 0.5) * shake * 12);
    trees();
    tracks();
    drawStation();
    train();
    particles();
  }

  // ---------------------------------------------------------------- vòng vẽ
  let raf = 0;
  let last = 0;
  let paused = true;
  const schedule = (): void => {
    if (!raf && !paused && !document.hidden) raf = requestAnimationFrame(frame);
  };
  function frame(now: number): void {
    raf = 0;
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    draw(dt);
    schedule();
  }
  const onVis = (): void => {
    last = 0;
    schedule();
  };
  document.addEventListener("visibilitychange", onVis);

  const resize = (): void => {
    W = Math.max(1, container.clientWidth);
    H = Math.max(1, container.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    for (const g of segs) if (!g.decided) g.spread = spreadOf(W, H);
    draw(0);
  };
  readColors();
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  const themeObs = new MutationObserver(() => {
    readColors();
    draw(0);
  });
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  resize();

  const begin = (kind: "pass" | "derail" | "arrive", branch: Branch | null): void => {
    if (kind !== "arrive") {
      // khung hình thưa: đưa tàu tới đúng ghi trước khi rẽ
      moveTo({ x: seg().x, y: seg().sw });
      seg().decided = true;
      seg().taken = branch;
    }
    motion = { kind, t: 0, branch, from: pos, hit: false };
  };
  /** Kết thúc chuyển động dở (pass / trật ray) để đoạn mới nối đúng chỗ. */
  const settle = (): void => {
    if (motion.kind === "pass") follow(seg(), motion.branch!, PASS_LEN);
    else if (motion.kind === "derail" && motion.branch !== null) follow(seg(), motion.branch, Math.max(FAN_LEN, BUFFER_AT - 0.03));
  };

  return {
    reset,
    junction() {
      if (motion.kind === "run") return; // ngã rẽ đầu tiên: reset() đã dựng
      settle();
      motion = { kind: "run" };
      addSegment(pos);
    },
    pass: (b) => begin("pass", b),
    derail: (b) => begin("derail", b),
    arrive() {
      settle();
      begin("arrive", null);
      station = { x: pos.x, y: pos.y - ARRIVE_LEN + 0.1 };
    },
    pause() {
      paused = true;
      cancelAnimationFrame(raf);
      raf = 0;
    },
    resume() {
      paused = false;
      last = 0;
      schedule();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      themeObs.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.remove();
    },
  };
}
