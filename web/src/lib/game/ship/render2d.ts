// Lớp vẽ Canvas 2D của Phi thuyền chữ (plan/phi-thuyen-chu, làm lại giao diện 2026-12-14): dùng khi tắt 3D,
// máy không có WebGL hoặc bật giảm chuyển động. Không gian trôi (3 lớp sao + tinh vân), thiên thạch đá có hố + vệt
// lửa, phi thuyền tự lái có lửa động cơ, laser, nổ (tia lửa + mảnh đá + sóng xung kích), rung khi trúng tàu.
// Giảm chuyển động: sao gần như đứng yên, không rung, nổ ngắn.
import { mulberry32 } from "../../quiz/random.ts";
import { reducedMotion } from "../common/env.ts";
import { BOSS_R, ROCK_R, SPACE, type SceneOptions, type SceneState, type ShipScene } from "./scene-types.ts";
import { drawShip2D } from "./ships.ts";

interface Star {
  x: number;
  y: number;
  /** Lớp 0 (xa) .. 1 (gần). */
  z: number;
  tw: number;
}
interface RockShape {
  verts: [number, number][];
  craters: { x: number; y: number; r: number }[];
  spin: number;
  phase: number;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  /** Mảnh đá: đa giác xoay. */
  shard?: { rot: number; vr: number };
}
interface Ring {
  x: number;
  y: number;
  r: number;
  t0: number;
  color: string;
}

function rockShape(seed: number): RockShape {
  const rnd = mulberry32(seed * 7919 + 13);
  const n = 11 + Math.floor(rnd() * 4);
  const verts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.78 + rnd() * 0.3;
    verts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const craters = Array.from({ length: 3 + Math.floor(rnd() * 3) }, () => {
    const a = rnd() * Math.PI * 2, d = rnd() * 0.5;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.1 + rnd() * 0.16 };
  });
  return { verts, craters, spin: (rnd() - 0.5) * 1.2, phase: rnd() * Math.PI * 2 };
}

export function createShip2D(container: HTMLElement, opts: SceneOptions): ShipScene {
  const canvas = document.createElement("canvas");
  canvas.className = "ship-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.append(canvas);
  const ctx0 = canvas.getContext("2d");
  if (!ctx0) {
    opts.onFail();
    return { reset() {}, shoot() {}, crash() {}, bossDown() {}, shipDown() {}, pause() {}, resume() {}, dispose: () => canvas.remove() };
  }
  const ctx = ctx0;
  const calm = reducedMotion();
  let W = 1, H = 1, U = 1, dpr = 1;
  const bg = document.createElement("canvas");

  const rnd = mulberry32(42);
  const stars: Star[] = Array.from({ length: 170 }, () => ({ x: rnd(), y: rnd(), z: rnd() ** 2, tw: rnd() * 6.28 }));

  function paintBackground(): void {
    bg.width = Math.round(W * dpr);
    bg.height = Math.round(H * dpr);
    const g = bg.getContext("2d")!;
    g.scale(dpr, dpr);
    const lin = g.createLinearGradient(0, 0, 0, H);
    lin.addColorStop(0, SPACE.top);
    lin.addColorStop(1, SPACE.bottom);
    g.fillStyle = lin;
    g.fillRect(0, 0, W, H);
    const r2 = mulberry32(7);
    for (let i = 0; i < 4; i++) {
      const x = r2() * W, y = r2() * H, r = (0.35 + r2() * 0.45) * Math.max(W, H);
      const rad = g.createRadialGradient(x, y, 0, x, y, r);
      rad.addColorStop(0, SPACE.nebula[i % SPACE.nebula.length]!);
      rad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rad;
      g.fillRect(0, 0, W, H);
    }
    // bụi sao rất xa (tĩnh)
    g.fillStyle = "rgba(234,240,255,0.35)";
    for (let i = 0; i < 260; i++) g.fillRect(r2() * W, r2() * H, 1, 1);
  }

  const resize = (): void => {
    W = Math.max(1, container.clientWidth);
    H = Math.max(1, container.clientHeight);
    U = Math.min(W, H);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    paintBackground();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  const shapes = new Map<number, RockShape>();
  const lastPos = new Map<number, { x: number; y: number }>();
  const bossShape = rockShape(999);
  const particles: Particle[] = [];
  const rings: Ring[] = [];
  const lasers: { x1: number; y1: number; x2: number; y2: number; t0: number }[] = [];
  let shake = 0;
  let flash = 0;
  let recoil = 0;
  let lastT = 0;
  let lastState: SceneState | null = null;
  let model = opts.ship();
  /** Vị trí + bán kính trùm ở khung gần nhất (đoạn kết: trùm đã biến khỏi state). */
  let lastBoss: { x: number; y: number; r: number } | null = null;
  let shipGone = false;
  let whiteFlash = 0;
  let disposed = false;
  const later = (ms: number, fn: () => void): void => {
    window.setTimeout(() => {
      if (!disposed) fn();
    }, ms);
  };

  const px = (fx: number): number => fx * W;
  const py = (fy: number): number => fy * H;

  function spawnBurst(x: number, y: number, big: boolean, crash: boolean): void {
    const n = calm ? 10 : big ? 46 : 26;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (big ? 0.55 : 0.38) * U * (0.3 + Math.random());
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0, max: 0.45 + Math.random() * 0.4, size: 1.5 + Math.random() * 2.5,
        color: crash ? SPACE.danger : SPACE.spark[i % SPACE.spark.length]!,
      });
    }
    if (!crash) {
      for (let i = 0; i < (calm ? 3 : big ? 12 : 7); i++) {
        const a = Math.random() * Math.PI * 2, s = 0.22 * U * (0.4 + Math.random());
        particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: 0, max: 0.7 + Math.random() * 0.4, size: U * (big ? 0.025 : 0.016) * (0.6 + Math.random()),
          color: big ? SPACE.boss[1] : SPACE.rock[1], shard: { rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 },
        });
      }
    }
    rings.push({ x, y, r: (big ? BOSS_R : ROCK_R) * U, t0: performance.now(), color: crash ? SPACE.danger : model.palette.laser });
  }

  function drawRock(x: number, y: number, r: number, shape: RockShape, t: number, palette: readonly string[], danger: boolean): void {
    // vệt lửa phía sau (thiên thạch lao xuống → vệt ở trên)
    ctx.globalCompositeOperation = "lighter";
    const tail = ctx.createLinearGradient(x, y - r * 3.4, x, y);
    tail.addColorStop(0, "rgba(255,120,40,0)");
    tail.addColorStop(0.7, danger ? "rgba(255,80,100,0.22)" : "rgba(255,150,70,0.18)");
    tail.addColorStop(1, danger ? "rgba(255,120,130,0.5)" : "rgba(255,200,120,0.42)");
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y);
    ctx.quadraticCurveTo(x - r * 0.2, y - r * 2, x, y - r * 3.6);
    ctx.quadraticCurveTo(x + r * 0.2, y - r * 2, x + r * 0.6, y);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";

    ctx.save();
    ctx.translate(x, y);
    if (danger) {
      ctx.shadowColor = SPACE.danger;
      ctx.shadowBlur = r * 0.8;
    }
    ctx.rotate(shape.phase + t * shape.spin);
    ctx.beginPath();
    shape.verts.forEach(([vx, vy], i) => (i === 0 ? ctx.moveTo(vx * r, vy * r) : ctx.lineTo(vx * r, vy * r)));
    ctx.closePath();
    const rot = shape.phase + t * shape.spin;
    // ánh sáng cố định từ trên-trái (bù góc xoay)
    const lx = Math.cos(-rot - 2.3) * r * 0.45, ly = Math.sin(-rot - 2.3) * r * 0.45;
    const fill = ctx.createRadialGradient(lx, ly, r * 0.1, 0, 0, r * 1.1);
    fill.addColorStop(0, palette[0]!);
    fill.addColorStop(0.55, palette[1]!);
    fill.addColorStop(1, palette[2]!);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.strokeStyle = danger ? SPACE.danger : "rgba(0,0,0,0.35)";
    ctx.stroke();
    for (const c of shape.craters) {
      ctx.beginPath();
      ctx.arc(c.x * r, c.y * r, c.r * r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(20,12,8,0.35)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(c.x * r + c.r * r * 0.25, c.y * r + c.r * r * 0.25, c.r * r * 0.8, 0.2, 1.9);
      ctx.strokeStyle = "rgba(255,240,220,0.22)";
      ctx.lineWidth = Math.max(1, r * 0.04);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoss(x: number, y: number, hp: number, t: number): void {
    const r = BOSS_R * U * (0.75 + 0.25 * hp);
    // quầng lõi đỏ
    const pulse = 0.6 + 0.4 * Math.sin(t * 4);
    const halo = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.8);
    halo.addColorStop(0, `rgba(255,77,109,${0.35 * pulse})`);
    halo.addColorStop(1, "rgba(255,77,109,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    drawRock(x, y, r, bossShape, t * 0.4, SPACE.boss, false);
    // vết nứt phát sáng
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.4 * bossShape.spin + bossShape.phase);
    ctx.strokeStyle = SPACE.core;
    ctx.lineWidth = Math.max(1.5, r * 0.05);
    ctx.shadowColor = SPACE.core;
    ctx.shadowBlur = r * 0.4 * pulse;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.2);
    ctx.lineTo(-r * 0.1, r * 0.05);
    ctx.lineTo(r * 0.15, -r * 0.3);
    ctx.lineTo(r * 0.5, -r * 0.05);
    ctx.moveTo(-r * 0.1, r * 0.05);
    ctx.lineTo(0, r * 0.45);
    ctx.stroke();
    ctx.restore();
  }

  function drawShip(x: number, y: number, bank: number, t: number): void {
    const s = U * 0.085;
    ctx.save();
    ctx.translate(x, y + recoil * s * 0.25);
    ctx.rotate(bank * 0.35);
    ctx.scale(1 - Math.abs(bank) * 0.28, 1);
    drawShip2D(ctx, model, s, t, calm);
    ctx.restore();
  }

  let raf = 0;
  let paused = false;
  let visible = true;
  const io = new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting);
    schedule();
  });
  io.observe(container);
  const onVis = (): void => schedule();
  document.addEventListener("visibilitychange", onVis);
  function schedule(): void {
    if (!raf && !paused && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    raf = 0;
    const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0;
    lastT = now;
    const t = now / 1000;
    const st = opts.state();
    lastState = st;
    model = opts.ship();
    const speed = calm ? 0.05 : 0.35 + st.speed * 0.9;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let sx = 0, sy = 0;
    if (shake > 0 && !calm) {
      sx = (Math.random() - 0.5) * shake * U * 0.04;
      sy = (Math.random() - 0.5) * shake * U * 0.04;
      shake = Math.max(0, shake - dt * 3);
    }
    ctx.translate(sx, sy);
    // nền (gradient + tinh vân) đứng yên — cảm giác bay do 3 lớp sao trôi
    ctx.drawImage(bg, 0, 0, bg.width, bg.height, 0, 0, W, H);
    // sao: lớp gần trôi nhanh, có vệt
    for (const s of stars) {
      s.y += dt * speed * (0.05 + s.z * 0.6);
      if (s.y > 1.02) {
        s.y -= 1.04;
        s.x = Math.random();
      }
      const a = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + s.tw)) * (0.4 + s.z * 0.6);
      const len = Math.max(1, s.z * speed * U * 0.025);
      ctx.fillStyle = `rgba(234,240,255,${a.toFixed(2)})`;
      ctx.fillRect(px(s.x), py(s.y), 1 + s.z * 1.4, len);
    }

    // thiên thạch
    const alive = new Set<number>();
    for (const r of st.rocks) {
      alive.add(r.uid);
      let sh = shapes.get(r.uid);
      if (!sh) shapes.set(r.uid, (sh = rockShape(r.uid)));
      lastPos.set(r.uid, { x: px(r.x), y: py(r.y) });
      drawRock(px(r.x), py(r.y), ROCK_R * U, sh, t, SPACE.rock, r.danger);
    }
    for (const uid of [...shapes.keys()]) {
      if (!alive.has(uid)) {
        shapes.delete(uid);
        lastPos.delete(uid);
      }
    }
    if (st.boss) {
      drawBoss(px(st.boss.x), py(st.boss.y), st.boss.hp, t);
      lastBoss = { x: px(st.boss.x), y: py(st.boss.y), r: BOSS_R * U * (0.75 + 0.25 * st.boss.hp) };
    }

    // vệt khói động cơ
    const shipX = px(st.ship.x), shipY = py(st.ship.y);
    if (!calm && !shipGone && Math.random() < 0.9) {
      for (const ex of model.engines) {
        particles.push({
          x: shipX + ex * U * 0.085 + (Math.random() - 0.5) * 3, y: shipY + U * 0.09, vx: (Math.random() - 0.5) * 12, vy: U * (0.25 + speed * 0.3),
          life: 0, max: 0.35, size: 2 + Math.random() * 2, color: model.palette.smoke,
        });
      }
    }
    // laser
    ctx.globalCompositeOperation = "lighter";
    for (let i = lasers.length - 1; i >= 0; i--) {
      const l = lasers[i]!;
      const k = (now - l.t0) / 160;
      if (k >= 1) {
        lasers.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = model.palette.laser;
      ctx.shadowColor = model.palette.laser;
      ctx.shadowBlur = 14;
      ctx.lineCap = "round";
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 2 + 4 * (1 - k);
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }
    // hạt
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]!;
      p.life += dt;
      if (p.life >= p.max) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.97;
      p.vy *= 0.97;
      const a = 1 - p.life / p.max;
      if (p.shard) {
        ctx.globalCompositeOperation = "source-over";
        p.shard.rot += p.shard.vr * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.shard.rot);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-p.size, -p.size * 0.5);
        ctx.lineTo(p.size * 0.8, -p.size * 0.7);
        ctx.lineTo(p.size * 0.4, p.size * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "lighter";
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.6 + a * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // sóng xung kích
    for (let i = rings.length - 1; i >= 0; i--) {
      const g = rings[i]!;
      const k = (now - g.t0) / 450;
      if (k >= 1) {
        rings.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r * (1 + k * 1.6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = "source-over";

    recoil = Math.max(0, recoil - dt * 6);
    if (!shipGone) drawShip(shipX, shipY + Math.sin(t * 2.2) * U * 0.008, st.ship.bank, t);
    // chớp trắng khi trùm nổ
    if (whiteFlash > 0) {
      ctx.fillStyle = `rgba(255,248,230,${(0.6 * whiteFlash).toFixed(2)})`;
      ctx.fillRect(-sx, -sy, W, H);
      whiteFlash = Math.max(0, whiteFlash - dt * 2.2);
    }

    // chớp đỏ viền khi trúng tàu
    if (flash > 0) {
      const v = ctx.createRadialGradient(W / 2, H / 2, U * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      v.addColorStop(0, "rgba(255,60,80,0)");
      v.addColorStop(1, `rgba(255,60,80,${(0.55 * flash).toFixed(2)})`);
      ctx.fillStyle = v;
      ctx.fillRect(-sx, -sy, W, H);
      flash = Math.max(0, flash - dt * 2.5);
    }
    schedule();
  }
  schedule();

  return {
    reset() {
      shapes.clear();
      lastPos.clear();
      particles.length = 0;
      rings.length = 0;
      lasers.length = 0;
      lastBoss = null;
      shipGone = false;
      whiteFlash = 0;
    },
    bossDown() {
      const b = lastBoss;
      if (!b) return;
      const n = calm ? 1 : 5;
      for (let i = 0; i < n; i++)
        later(i * 200, () => {
          const a = Math.random() * Math.PI * 2, d = i ? b.r * 0.6 * Math.random() : 0;
          spawnBurst(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, true, false);
          shake = Math.max(shake, 0.6);
        });
      later(n * 200, () => {
        rings.push({ x: b.x, y: b.y, r: b.r * 1.6, t0: performance.now(), color: SPACE.core });
        rings.push({ x: b.x, y: b.y, r: b.r * 0.8, t0: performance.now(), color: model.palette.laser });
        if (!calm) whiteFlash = 1;
        shake = 1;
      });
    },
    shipDown() {
      const st = lastState ?? opts.state();
      const x = px(st.ship.x), y = py(st.ship.y);
      shipGone = true;
      const n = calm ? 1 : 3;
      for (let i = 0; i < n; i++)
        later(i * 180, () => {
          spawnBurst(x + (Math.random() - 0.5) * U * 0.06, y + (Math.random() - 0.5) * U * 0.06, i === n - 1, true);
          shake = 1;
          flash = 1;
        });
    },
    shoot(uid) {
      const st = lastState ?? opts.state();
      const target = uid === -1 ? (st.boss ? { x: px(st.boss.x), y: py(st.boss.y) } : null) : (lastPos.get(uid) ?? null);
      if (!target) return;
      const sy = py(st.ship.y) - U * 0.09;
      for (const g of model.guns) {
        const sx = px(st.ship.x) + g * U * 0.085;
        lasers.push({ x1: sx, y1: sy, x2: target.x, y2: target.y, t0: performance.now() });
      }
      recoil = 1;
      spawnBurst(target.x, target.y, uid === -1, false);
      if (uid !== -1) {
        shapes.delete(uid);
        lastPos.delete(uid);
      }
    },
    crash() {
      const st = lastState ?? opts.state();
      spawnBurst(px(st.ship.x), py(st.ship.y), false, true);
      shake = 1;
      flash = 1;
    },
    pause() {
      paused = true;
      cancelAnimationFrame(raf);
      raf = 0;
    },
    resume() {
      paused = false;
      lastT = 0;
      schedule();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.remove();
    },
  };
}
