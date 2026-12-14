// Cảnh 3D của Phi thuyền chữ (plan/phi-thuyen-chu Q4, làm lại giao diện 2026-12-14). Chỉ tải bằng import() động.
// Lớp trình bày: mỗi khung đọc SceneState (phân số 0..1) — camera nhìn thẳng mặt phẳng z = 0 nên phép chiếu tuyến
// tính, nhãn DOM (tọa độ %) khớp mesh. Thiên thạch: icosahedron chia mịn + nhiễu theo seed, màu đỉnh, vệt lửa;
// phi thuyền tự lái (nghiêng cánh, lửa động cơ nhấp nháy, vệt hạt); tinh vân + 2 lớp sao trôi; laser phát sáng,
// nổ = tia lửa + mảnh đá + vòng xung kích; trùm có lõi đỏ phát sáng.
import * as THREE from "three";
import { mulberry32 } from "../../quiz/random.ts";
import { reducedMotion } from "../common/env.ts";
import { createHost, disposeTree } from "../common/three-host.ts";
import { BOSS_R, ROCK_R, type SceneOptions, type ShipScene } from "./scene-types.ts";

export { webglAvailable } from "../common/env.ts";
export type { ShipScene } from "./scene-types.ts";

// Màu vật thể (WebGL — không phải màu giao diện)
const C = {
  space: 0x070b22, star: 0xeaf0ff, rockA: 0x9c8672, rockB: 0x5c4a3e, bossA: 0x7a5cc8, bossB: 0x2e1f5c, core: 0xff4d6d,
  hull: 0xe9eef8, wing: 0x3f7cff, cockpit: 0x39c6ff, flame: 0xffb347, laser: 0x5fe3ff, spark: 0xffc46b, danger: 0xff5a6e,
};
const CAM_Z = 10;
const FOV = 50;

/** Nhiễu mượt theo seed (tổng sin nhiều tần số) — đủ cho đá low-poly, không cần thư viện. */
function noise3(seed: number): (x: number, y: number, z: number) => number {
  const r = mulberry32(seed);
  const waves = Array.from({ length: 6 }, (_, i) => ({ f: 1.3 + i * 1.1 + r(), a: 0.5 / (i + 1), px: r() * 6, py: r() * 6, pz: r() * 6 }));
  return (x, y, z) => waves.reduce((s, w) => s + w.a * Math.sin(x * w.f + w.px) * Math.sin(y * w.f + w.py) * Math.sin(z * w.f + w.pz), 0);
}

function rockGeometry(seed: number, a: number, b: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const n = noise3(seed);
  const r = mulberry32(seed + 1);
  const sx = 0.85 + r() * 0.3, sy = 0.85 + r() * 0.3;
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const ca = new THREE.Color(a), cb = new THREE.Color(b), c = new THREE.Color();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const h = n(v.x * 1.7, v.y * 1.7, v.z * 1.7);
    // hố: lõm ở chỗ nhiễu thấp
    const d = 1 + h * 0.35 - (h < -0.25 ? 0.12 : 0);
    pos.setXYZ(i, v.x * d * sx, v.y * d * sy, v.z * d);
    c.copy(cb).lerp(ca, Math.min(1, Math.max(0, 0.5 + h * 1.4)));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** Texture tròn mờ (vệt lửa, tinh vân, hạt). */
function glowTexture(inner: string, outer: string): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  const rad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rad.addColorStop(0, inner);
  rad.addColorStop(1, outer);
  g.fillStyle = rad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createShipScene(container: HTMLElement, opts: SceneOptions): ShipScene {
  const calm = reducedMotion();
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 10, 0.1, 120);
  camera.position.set(0, 0, CAM_Z);
  camera.lookAt(0, 0, 0);
  let W = 1, H = 1, rockScale = 0.6, bossScale = 1.4;
  const shipGroup = new THREE.Group();
  const host = createHost(container, camera, {
    onFail: opts.onFail,
    canvasClass: "ship-canvas",
    background: C.space,
    onResize: (w, h) => {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      H = 2 * CAM_Z * Math.tan((FOV * Math.PI) / 360);
      W = H * camera.aspect;
      // bán kính px = R × min(w, h) (khớp nhãn DOM) → đổi ra đơn vị thế giới
      const u = (Math.min(w, h) / h) * H;
      rockScale = ROCK_R * u;
      bossScale = BOSS_R * u;
      shipGroup.scale.setScalar(u * 0.085);
    },
    onFrame: (now) => frame(now),
  });
  const { scene } = host;
  const toWorld = (fx: number, fy: number, out: THREE.Vector3): THREE.Vector3 => out.set((fx - 0.5) * W, (0.5 - fy) * H, 0);
  const owned: THREE.Material[] = [];
  const own = <M extends THREE.Material>(m: M): M => {
    owned.push(m);
    return m;
  };
  const textures: THREE.Texture[] = [];
  const tex = (t: THREE.CanvasTexture): THREE.CanvasTexture => {
    textures.push(t);
    return t;
  };

  scene.add(new THREE.HemisphereLight(0xbfd0ff, 0x1a1030, 1.1));
  const sun = new THREE.DirectionalLight(0xfff1dd, 2.2);
  sun.position.set(-5, 7, 9);
  scene.add(sun);

  // --- tinh vân (sprite lớn mờ ở xa)
  const nebulaColors = ["rgba(124,77,255,0.55)", "rgba(0,200,255,0.4)", "rgba(255,90,160,0.4)"];
  const nebulae: THREE.Sprite[] = [];
  const nr = mulberry32(5);
  for (let i = 0; i < 4; i++) {
    const m = own(new THREE.SpriteMaterial({ map: tex(glowTexture(nebulaColors[i % 3]!, "rgba(0,0,0,0)")), transparent: true, depthWrite: false, opacity: 0.55 }));
    const s = new THREE.Sprite(m);
    s.position.set((nr() - 0.5) * 40, (nr() - 0.5) * 30, -45);
    s.scale.setScalar(26 + nr() * 18);
    scene.add(s);
    nebulae.push(s);
  }

  // --- sao: 2 lớp
  const layers = [
    { n: 500, z: [-40, -15] as const, size: 0.12, speed: 1 },
    { n: 160, z: [-12, -3] as const, size: 0.07, speed: 2.6 },
  ].map((L) => {
    const pos = new Float32Array(L.n * 3);
    const r = mulberry32(L.n);
    for (let i = 0; i < L.n; i++) pos.set([(r() - 0.5) * 70, (r() - 0.5) * 50, L.z[0] + r() * (L.z[1] - L.z[0])], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, own(new THREE.PointsMaterial({ color: C.star, size: L.size, sizeAttenuation: true, transparent: true, opacity: 0.9 })));
    scene.add(pts);
    return { pts, speed: L.speed };
  });

  // --- phi thuyền
  const std = (color: number, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
    own(new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.45, metalness: 0.35, ...extra }));
  const ship = new THREE.Group();
  shipGroup.add(ship);
  const hullMat = std(C.hull);
  // thân: tiện tròn, mũi hướng lên (+y)
  const profile = [
    [0, 1.05],
    [0.17, 0.7],
    [0.26, 0.1],
    [0.22, -0.45],
    [0.14, -0.62],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile.reverse(), 10), hullMat);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.2);
  wingShape.lineTo(0.95, -0.45);
  wingShape.lineTo(0.85, -0.62);
  wingShape.lineTo(0, -0.4);
  wingShape.lineTo(-0.85, -0.62);
  wingShape.lineTo(-0.95, -0.45);
  wingShape.closePath();
  const wings = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape, { depth: 0.08, bevelEnabled: false }), std(C.wing));
  wings.position.z = -0.04;
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), std(C.cockpit, { emissive: 0x0b3c7a, roughness: 0.1, metalness: 0.6 }));
  cockpit.scale.set(1, 1.9, 0.9);
  cockpit.position.set(0, 0.35, 0.14);
  ship.add(body, wings, cockpit);
  const flameTex = tex(glowTexture("rgba(255,245,210,1)", "rgba(255,120,40,0)"));
  const flames: THREE.Sprite[] = [];
  for (const ex of [-0.28, 0.28]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.45, 8), std(0x9aa6c4));
    pod.position.set(ex, -0.38, 0);
    const f = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: flameTex, color: C.flame, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));
    f.position.set(ex, -0.85, 0);
    ship.add(pod, f);
    flames.push(f);
  }
  scene.add(shipGroup);

  // --- thiên thạch
  const rockMat = std(0xffffff, { vertexColors: true, roughness: 0.95, metalness: 0 });
  const dangerMat = std(0xffffff, { vertexColors: true, roughness: 0.95, metalness: 0, emissive: C.danger, emissiveIntensity: 0.35 });
  const trailMat = own(
    new THREE.SpriteMaterial({ map: tex(glowTexture("rgba(255,180,100,0.9)", "rgba(255,90,40,0)")), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.55 }),
  );
  interface RockObj {
    g: THREE.Group;
    mesh: THREE.Mesh;
    spin: THREE.Vector3;
  }
  const rocks = new Map<number, RockObj>();
  function makeRock(uid: number): RockObj {
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(rockGeometry(uid, C.rockA, C.rockB), rockMat);
    const trailSprite = new THREE.Sprite(trailMat);
    trailSprite.scale.set(1.5, 4.2, 1);
    trailSprite.position.set(0, 2.1, -0.4);
    g.add(trailSprite, mesh);
    scene.add(g);
    const r = mulberry32(uid);
    mesh.rotation.set(r() * 6, r() * 6, r() * 6);
    return { g, mesh, spin: new THREE.Vector3((r() - 0.5) * 1.6, (r() - 0.5) * 1.6, (r() - 0.5) * 0.8) };
  }
  function removeRock(uid: number): void {
    const o = rocks.get(uid);
    if (!o) return;
    rocks.delete(uid);
    scene.remove(o.g);
    o.mesh.geometry.dispose();
  }

  // --- trùm: đá tím lớn + lõi đỏ phát sáng + đèn điểm
  const boss = new THREE.Group();
  const bossMat = std(0xffffff, { vertexColors: true, roughness: 0.8, metalness: 0.1 });
  const bossRock = new THREE.Mesh(rockGeometry(4242, C.bossA, C.bossB), bossMat);
  const coreMat = std(C.core, { emissive: C.core, emissiveIntensity: 1.4 });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), coreMat);
  core.position.z = 0.8;
  const coreLight = new THREE.PointLight(C.core, 6, 8);
  const halo = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: tex(glowTexture("rgba(255,77,109,0.8)", "rgba(255,77,109,0)")), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));
  halo.scale.setScalar(4);
  boss.add(halo, bossRock, core, coreLight);
  boss.visible = false;
  scene.add(boss);

  // --- hiệu ứng
  const laserMat = own(new THREE.MeshBasicMaterial({ color: C.laser, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  const laserGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  const lasers: { m: THREE.Mesh; t0: number }[] = [];
  const sparkTex = tex(glowTexture("rgba(255,255,255,1)", "rgba(255,255,255,0)"));
  interface Burst {
    pts: THREE.Points;
    vel: Float32Array;
    t0: number;
    shards: { m: THREE.Mesh; v: THREE.Vector3; s: THREE.Vector3 }[];
    ring: THREE.Mesh;
    ringBase: number;
  }
  const bursts: Burst[] = [];
  const ringGeo = new THREE.RingGeometry(0.9, 1, 40);
  const shardGeo = new THREE.TetrahedronGeometry(0.22, 0);
  const rnd = mulberry32(77);
  function explode(at: THREE.Vector3, big: boolean, color: number): void {
    const n = calm ? 14 : big ? 90 : 55;
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    const sc = big ? bossScale : rockScale;
    for (let i = 0; i < n; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      const a = rnd() * Math.PI * 2, b = (rnd() - 0.5) * Math.PI, s = (big ? 7 : 4.5) * (0.3 + rnd()) * sc;
      vel.set([Math.cos(a) * Math.cos(b) * s, Math.sin(a) * Math.cos(b) * s, Math.sin(b) * s], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size: (big ? 0.9 : 0.6) * sc, map: sparkTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    scene.add(pts);
    const shards =
      color === C.danger
        ? []
        : Array.from({ length: calm ? 3 : big ? 12 : 7 }, () => {
            const m = new THREE.Mesh(shardGeo, big ? bossMat : rockMat);
            m.position.copy(at);
            m.scale.setScalar((big ? 1.6 : 1) * (0.5 + rnd()) * sc);
            scene.add(m);
            const a = rnd() * Math.PI * 2;
            return { m, v: new THREE.Vector3(Math.cos(a), Math.sin(a), rnd() - 0.5).multiplyScalar((2 + rnd() * 3) * sc), s: new THREE.Vector3(rnd() * 8, rnd() * 8, rnd() * 8) };
          });
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    ring.position.copy(at);
    ring.scale.setScalar(sc);
    scene.add(ring);
    bursts.push({ pts, vel, t0: performance.now(), shards, ring, ringBase: sc });
  }
  const puffs: { p: THREE.Points; t0: number }[] = [];
  const puffMat = own(new THREE.PointsMaterial({ color: 0xffbe78, size: 0.18, map: sparkTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.5 }));

  let shake = 0;
  let hitFlash = 0;
  let recoil = 0;
  let lastT = 0;

  function frame(now: number): void {
    const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0;
    lastT = now;
    const t = now / 1000;
    const st = opts.state();
    const speed = calm ? 0.08 : 0.5 + st.speed * 1.2;

    for (const L of layers) {
      const p = L.pts.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - dt * speed * L.speed * 3;
        if (y < -25) y += 50;
        p.setY(i, y);
      }
      p.needsUpdate = true;
    }
    for (const nb of nebulae) {
      nb.position.y -= dt * speed * 0.25;
      if (nb.position.y < -35) nb.position.y += 70;
    }

    // tàu
    toWorld(st.ship.x, st.ship.y, shipGroup.position);
    const sc = shipGroup.scale.x;
    shipGroup.position.y += Math.sin(t * 2.2) * sc * 0.08 - recoil * sc * 0.15;
    ship.rotation.set(-0.25, st.ship.bank * 0.6, -st.ship.bank * 0.35);
    recoil = Math.max(0, recoil - dt * 6);
    flames.forEach((f, i) => {
      const k = 0.8 + 0.25 * Math.sin(t * 38 + i * 2) + (calm ? 0 : 0.15 * Math.random());
      f.scale.set(0.45 * k, 0.95 * k * (1 + speed * 0.3), 1);
    });
    hullMat.emissive.setHex(hitFlash > now ? C.danger : 0x000000);
    // vệt hạt động cơ
    if (!calm) {
      const g = new THREE.BufferGeometry();
      const b = shipGroup.position;
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([b.x - 0.28 * sc, b.y - 0.95 * sc, 0, b.x + 0.28 * sc, b.y - 0.95 * sc, 0]), 3));
      const p = new THREE.Points(g, puffMat);
      scene.add(p);
      puffs.push({ p, t0: now });
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const pf = puffs[i]!;
      if (now - pf.t0 > 380) {
        scene.remove(pf.p);
        pf.p.geometry.dispose();
        puffs.splice(i, 1);
        continue;
      }
      pf.p.position.y -= dt * speed * 6 * sc;
    }

    // thiên thạch
    const alive = new Set<number>();
    for (const r of st.rocks) {
      alive.add(r.uid);
      let o = rocks.get(r.uid);
      if (!o) rocks.set(r.uid, (o = makeRock(r.uid)));
      toWorld(r.x, r.y, o.g.position);
      o.g.scale.setScalar(rockScale);
      o.mesh.rotation.x += o.spin.x * dt;
      o.mesh.rotation.y += o.spin.y * dt;
      o.mesh.rotation.z += o.spin.z * dt;
      o.mesh.material = r.danger ? dangerMat : rockMat;
    }
    for (const uid of [...rocks.keys()]) if (!alive.has(uid)) removeRock(uid);
    boss.visible = st.boss !== null;
    if (st.boss) {
      toWorld(st.boss.x, st.boss.y, boss.position);
      boss.scale.setScalar(bossScale * (0.75 + 0.25 * st.boss.hp));
      bossRock.rotation.y += dt * 0.35;
      bossRock.rotation.x += dt * 0.2;
      const pulse = 0.6 + 0.4 * Math.sin(t * 4);
      coreMat.emissiveIntensity = 0.8 + pulse;
      coreLight.intensity = 3 + pulse * 5;
      halo.scale.setScalar(3.2 + pulse);
    }

    // laser
    for (let i = lasers.length - 1; i >= 0; i--) {
      const l = lasers[i]!;
      const k = (now - l.t0) / 170;
      if (k >= 1) {
        scene.remove(l.m);
        (l.m.material as THREE.Material).dispose();
        lasers.splice(i, 1);
        continue;
      }
      (l.m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    }
    // nổ
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]!;
      const k = (now - b.t0) / 750;
      if (k >= 1) {
        scene.remove(b.pts, b.ring, ...b.shards.map((s) => s.m));
        b.pts.geometry.dispose();
        (b.pts.material as THREE.Material).dispose();
        (b.ring.material as THREE.Material).dispose();
        bursts.splice(i, 1);
        continue;
      }
      const bp = b.pts.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let j = 0; j < bp.count; j++) bp.setXYZ(j, bp.getX(j) + b.vel[j * 3]! * dt, bp.getY(j) + b.vel[j * 3 + 1]! * dt, bp.getZ(j) + b.vel[j * 3 + 2]! * dt);
      bp.needsUpdate = true;
      (b.pts.material as THREE.PointsMaterial).opacity = 1 - k;
      for (const s of b.shards) {
        s.m.position.addScaledVector(s.v, dt);
        s.m.rotation.x += s.s.x * dt;
        s.m.rotation.y += s.s.y * dt;
        s.m.scale.multiplyScalar(1 - dt * 1.2);
      }
      b.ring.scale.setScalar(b.ringBase * (1 + k * 1.6));
      (b.ring.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9;
    }
    // rung camera
    camera.position.set(0, 0, CAM_Z);
    if (shake > 0) {
      camera.position.x = (Math.random() - 0.5) * shake * 0.5;
      camera.position.y = (Math.random() - 0.5) * shake * 0.5;
      shake = Math.max(0, shake - dt * 3);
    }
  }
  host.start();

  return {
    reset() {
      for (const uid of [...rocks.keys()]) removeRock(uid);
      boss.visible = false;
    },
    shoot(uid) {
      const at = uid === -1 ? boss.position.clone() : (rocks.get(uid)?.g.position.clone() ?? null);
      if (!at) return;
      const from = shipGroup.position.clone().add(new THREE.Vector3(0, shipGroup.scale.x * 1.05, 0));
      const dir = at.clone().sub(from);
      const len = dir.length();
      const beam = new THREE.Mesh(laserGeo, laserMat.clone());
      const w = shipGroup.scale.x * 0.07;
      beam.scale.set(w, len, w);
      beam.position.copy(from).addScaledVector(dir, 0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      scene.add(beam);
      lasers.push({ m: beam, t0: performance.now() });
      recoil = 1;
      if (uid !== -1) removeRock(uid);
      explode(at, uid === -1, C.spark);
    },
    crash() {
      hitFlash = performance.now() + 350;
      explode(shipGroup.position.clone(), false, C.danger);
      if (!calm) shake = 1;
    },
    pause() {
      host.pause();
    },
    resume() {
      lastT = 0;
      host.start();
    },
    dispose() {
      for (const uid of [...rocks.keys()]) removeRock(uid);
      for (const l of lasers) (l.m.material as THREE.Material).dispose();
      for (const b of bursts) disposeTree(b.pts);
      for (const pf of puffs) pf.p.geometry.dispose();
      for (const t of textures) t.dispose();
      for (const m of owned) m.dispose();
      laserGeo.dispose();
      ringGeo.dispose();
      shardGeo.dispose();
      host.dispose();
    },
  };
}
