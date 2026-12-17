// Cảnh 3D của Bẻ ghi đường ray (plan/be-ghi-duong-ray Q4). Chỉ tải bằng import() động. Cùng hợp đồng scene-types.ts với
// render2d.ts; biển chữ là DOM. Đầu tàu luôn ở gốc tọa độ, nhóm `world` trôi về phía sau; các đoạn đường lấy từ một kho
// cố định và dùng chung geometry nên chơi bao lâu cũng không tăng bộ nhớ GPU.
//
// Vị trí tàu là quãng đường D dọc tuyến: mỗi khung hình tính D đích theo session rồi cho tàu đuổi theo, nhờ vậy đổi tốc độ
// (chốt sớm, sang đoạn mới) không giật.
import * as THREE from "three";
import { reducedMotion } from "../common/env.ts";
import { createHost, cssColor } from "../common/three-host.ts";
import type { RailScene, SceneOptions } from "./scene-types.ts";
import { ARRIVE_MS, type Branch, PASS_MS } from "./session.ts";
import { BUFFER, buildTracks, EXT, FAN, offsetAt, RUN, type TrackGeo, type TrackSet } from "./track3d.ts";

// Màu lấy từ token --color-<tên>; riêng trời và khói không có token.
const TOKENS = [
  "rail-ground", "rail-ground-alt", "rail-tree", "rail-tree-dark", "rail-ballast", "rail-tie", "rail-steel", "rail-train",
  "rail-train-roof", "rail-train-trim", "rail-lamp", "rail-platform", "rail-roof", "primary", "danger", "success",
] as const;
type Token = (typeof TOKENS)[number];
const SKY = { light: 0xcfe7f3, dark: 0x101a2b };
const HILL = { light: 0xa9cfae, dark: 0x1b2c36 };

const BRANCHES: readonly Branch[] = [0, 1, 2];
const FOV = 55;
/** Lệch sang bên một chút để đầu máy không bị toa che. */
const CAM = { x: 4, y: 11, z: 20, aim: -12 };
const CAR = 2.6;
const GAP = 0.35;
const CARS = 3;
const SEG_LEN = RUN + FAN;
const ARRIVE_LEN = 27;
const REVERSE_S = 0.65;
/** Trật ray: đẩy khung nhìn lên bấy nhiêu phần chiều cao để bảng lời giải không che tàu. */
const DERAIL_SHIFT = 0.24;
/** Bề ngang hàng biển ở cảnh 3D (px) — CSS .rail-play.is-3d .rail-signs. */
const SIGN_ROW_PX = 704;
const CELL = 6.5;
const SMOKE = 36;
const CONFETTI = 90;

interface Segment {
  /** Quãng đường ở đầu đoạn, và vị trí đầu đoạn. */
  d0: number;
  x: number;
  z: number;
  /** Nhánh tàu đang đi (có thể là đường cụt). */
  taken: Branch | null;
  /** Nhánh thông = đáp án đúng: đoạn sau nối vào đây. */
  open: Branch | null;
  slot: Slot;
}
/** Vật thể của một đoạn đường (kho cố định, dùng lại). */
interface Slot {
  g: THREE.Group;
  tail: THREE.Group;
  run: THREE.Group;
  fan: THREE.Group;
  fans: THREE.Group[];
  exts: THREE.Group[];
  buffers: THREE.Group[];
  glows: THREE.Mesh[];
  lamps: THREE.Mesh[];
  blades: THREE.Group;
  arrow: THREE.Group;
  tunnel: THREE.Group;
  /** 0..1: nhánh / đường hầm đang hiện dần. */
  grow: number;
}
type Motion = { kind: "run" | "pass" | "derail" | "arrive"; t: number; branch: Branch | null; hit: boolean };
interface Bit {
  on: boolean;
  p: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  max: number;
  size: number;
  spin: number;
}

const hash = (i: number, j: number): number => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
const smooth = (t: number): number => t * t * (3 - 2 * t);

export function createRail3D(container: HTMLElement, opts: SceneOptions): RailScene {
  const calm = reducedMotion();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 260);
  let spread = 7;
  let dark = false;
  let W = 1, H = 1;
  let ready = false;

  // ---------------------------------------------------------------- vật liệu
  const mats = Object.fromEntries(TOKENS.map((t) => [t, new THREE.MeshLambertMaterial()])) as Record<Token, THREE.MeshLambertMaterial>;
  const matWindow = new THREE.MeshLambertMaterial();
  const matHill = new THREE.MeshBasicMaterial({ fog: false });
  const matShade = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false });
  const matGlow = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const matArrow = new THREE.MeshBasicMaterial();
  const matSmoke = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
  const matBeam = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  const matConfetti = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const matHole = new THREE.MeshBasicMaterial({ color: 0x14161c });

  const geos: THREE.BufferGeometry[] = [];
  const geo = <G extends THREE.BufferGeometry>(g: G): G => {
    geos.push(g);
    return g;
  };
  const instanced: THREE.InstancedMesh[] = [];
  const unitBox = geo(new THREE.BoxGeometry(1, 1, 1));
  const wheelGeo = geo(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 12).rotateZ(Math.PI / 2));

  const mesh = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const box = (parent: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => {
    const o = mesh(parent, unitBox, m, x, y, z);
    o.scale.set(w, h, d);
    return o;
  };

  // ---------------------------------------------------------------- khung cảnh
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f7a, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.position.set(-18, 30, 16);
  const beam = new THREE.SpotLight(0xffe9a3, 0, 60, 0.42, 0.7, 0.6);
  const fog = new THREE.Fog(SKY.light, 60, 165);

  const applyTheme = (): void => {
    for (const t of TOKENS) mats[t].color.copy(cssColor(`--color-${t}`, 0x888888));
    const sky = dark ? SKY.dark : SKY.light;
    host.scene.background = new THREE.Color(sky);
    fog.color.set(sky);
    hemi.intensity = dark ? 1.5 : 2;
    sun.intensity = dark ? 0.7 : 2;
    sun.color.set(dark ? 0x9db8ff : 0xfff3dc);
    beam.intensity = dark ? 42 : 0;
    matHill.color.set(dark ? HILL.dark : HILL.light);
    matGlow.color.copy(mats.primary.color);
    matArrow.color.copy(mats.primary.color);
    matBeam.color.copy(mats["rail-lamp"].color);
    matBeam.visible = dark;
    const lamp = mats["rail-lamp"];
    lamp.emissive.copy(lamp.color).multiplyScalar(dark ? 0.9 : 0.15);
    matWindow.color.copy(dark ? lamp.color : mats["rail-steel"].color);
    matWindow.emissive.copy(lamp.color).multiplyScalar(dark ? 0.8 : 0);
    for (const t of ["primary", "danger", "success"] as const) mats[t].emissive.copy(mats[t].color).multiplyScalar(0.5);
    CONFETTI_TOKENS.forEach((t, k) => {
      for (let i = k; i < CONFETTI; i += CONFETTI_TOKENS.length) confettiMesh.setColorAt(i, mats[t].color);
    });
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
  };

  const host = createHost(container, camera, {
    onFail: opts.onFail,
    canvasClass: "rail-canvas",
    onTheme: (d) => {
      dark = d;
      if (ready) applyTheme();
    },
    onResize: (w, h) => {
      W = w;
      H = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (ready) layout();
    },
    onFrame: (now) => {
      const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
      last = now;
      update(dt);
    },
  });
  const { scene } = host;
  let last = 0;
  scene.fog = fog;
  scene.add(hemi, sun, beam, beam.target);

  const ground = mesh(scene, geo(new THREE.PlaneGeometry(420, 320).rotateX(-Math.PI / 2)), mats["rail-ground"], 0, 0, -90);
  ground.position.y = -0.01;
  // dãy đồi xa đứng yên theo tàu
  const hillGeo = geo(new THREE.IcosahedronGeometry(1, 2));
  for (let i = 0; i < 9; i++) {
    const m = mesh(scene, hillGeo, matHill, (i - 4) * 46 + (hash(i, 3) - 0.5) * 24, -3, -190);
    m.scale.set(34 + hash(i, 1) * 18, 11 + hash(i, 2) * 12, 8);
  }

  const world = new THREE.Group();
  scene.add(world);

  const makeInstanced = (g: THREE.BufferGeometry, m: THREE.Material, n: number, parent: THREE.Object3D = world): THREE.InstancedMesh => {
    const o = new THREE.InstancedMesh(g, m, n);
    o.frustumCulled = false;
    o.count = 0;
    instanced.push(o);
    parent.add(o);
    return o;
  };
  const STRIPE = 9;
  const stripes = makeInstanced(geo(new THREE.PlaneGeometry(420, STRIPE).rotateX(-Math.PI / 2)), mats["rail-ground-alt"], 12);
  const MAX = 400;
  const trunks = makeInstanced(geo(new THREE.CylinderGeometry(0.16, 0.22, 1, 5).translate(0, 0.5, 0)), mats["rail-tie"], MAX);
  const pines = makeInstanced(geo(new THREE.ConeGeometry(1, 2.6, 7).translate(0, 1.9, 0)), mats["rail-tree-dark"], MAX);
  const rounds = makeInstanced(geo(new THREE.IcosahedronGeometry(1.05, 1).translate(0, 1.8, 0)), mats["rail-tree"], MAX);
  const shades = makeInstanced(geo(new THREE.CircleGeometry(1.15, 12).rotateX(-Math.PI / 2).translate(0.3, 0.04, -0.2)), matShade, MAX);
  const houses = makeInstanced(geo(new THREE.BoxGeometry(2.6, 1.7, 2.2).translate(0, 0.85, 0)), mats["rail-train-roof"], MAX);
  const roofs = makeInstanced(geo(new THREE.ConeGeometry(2.15, 1.3, 4).rotateY(Math.PI / 4).translate(0, 2.35, 0)), mats["rail-roof"], MAX);
  const panes = makeInstanced(geo(new THREE.PlaneGeometry(0.6, 0.6).translate(0.55, 0.95, 1.12)), matWindow, MAX);

  const ballGeo = geo(new THREE.IcosahedronGeometry(1, 1));
  const smokeMesh = makeInstanced(ballGeo, matSmoke, SMOKE);
  const CONFETTI_TOKENS = ["rail-train", "rail-train-trim", "rail-roof", "rail-tree", "danger"] as const;
  const confettiMesh = makeInstanced(geo(new THREE.PlaneGeometry(0.34, 0.2)), matConfetti, CONFETTI);

  // ---------------------------------------------------------------- tàu
  const train: THREE.Group[] = [];
  const shadeGeo = geo(new THREE.PlaneGeometry(2, CAR + 0.4).rotateX(-Math.PI / 2));
  const boiler = geo(new THREE.CylinderGeometry(0.56, 0.56, 1.5, 14).rotateX(Math.PI / 2));
  const chimney = geo(new THREE.CylinderGeometry(0.22, 0.14, 0.6, 10));
  const dome = geo(new THREE.SphereGeometry(0.2, 10, 6));
  const lampGeo = geo(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12).rotateX(Math.PI / 2));
  const beamGeo = geo(new THREE.ConeGeometry(3.4, 15, 20, 1, true).translate(0, -7.5, 0).rotateX(Math.PI / 2 - 0.06));
  for (let i = 0; i < CARS; i++) {
    const c = new THREE.Group();
    // gốc ở giữa toa, đầu toa về -z
    mesh(c, shadeGeo, matShade, 0.25, 0.14, 0);
    box(c, mats["rail-steel"], 1.3, 0.22, CAR, 0, 0.62, 0);
    for (const x of [-0.6, 0.6]) for (const z of i === 0 ? [-0.8, 0, 0.8] : [-0.75, 0.75]) mesh(c, wheelGeo, mats["rail-steel"], x, 0.6, z);
    if (i === 0) {
      mesh(c, boiler, mats["rail-train"], 0, 1.3, -0.45);
      box(c, mats["rail-train-trim"], 1.2, 0.1, 0.12, 0, 1.82, -0.2);
      mesh(c, chimney, mats["rail-steel"], 0, 2.05, -0.8);
      mesh(c, dome, mats["rail-train-trim"], 0, 1.9, 0.02);
      mesh(c, lampGeo, mats["rail-lamp"], 0, 1.4, -1.25);
      box(c, mats["rail-train"], 1.4, 1.5, 0.95, 0, 1.45, 0.8);
      box(c, matWindow, 1.0, 0.45, 0.04, 0, 1.75, 1.29);
      box(c, matWindow, 1.44, 0.42, 0.5, 0, 1.75, 0.8);
      box(c, mats["rail-train-roof"], 1.65, 0.14, 1.25, 0, 2.27, 0.8);
      const cow = box(c, mats["rail-train-trim"], 1.15, 0.3, 0.3, 0, 0.5, -1.4);
      cow.rotation.x = 0.5;
      mesh(c, beamGeo, matBeam, 0, 1.4, -1.3);
    } else {
      box(c, mats["rail-train"], 1.45, 1.05, CAR, 0, 1.25, 0);
      box(c, mats["rail-train-trim"], 1.48, 0.12, CAR + 0.02, 0, 0.95, 0);
      for (const z of [-0.8, 0, 0.8]) box(c, matWindow, 1.49, 0.42, 0.52, 0, 1.42, z);
      box(c, mats["rail-train-roof"], 1.6, 0.16, CAR + 0.1, 0, 1.85, 0);
      box(c, mats["rail-train-roof"], 0.9, 0.14, CAR - 0.5, 0, 1.98, 0);
    }
    world.add(c);
    train.push(c);
  }

  // ---------------------------------------------------------------- kho đoạn đường
  let tracks: TrackSet = buildTracks(spread);
  const trackGroup = (t: TrackGeo): THREE.Group => {
    const g = new THREE.Group();
    mesh(g, t.ballast, mats["rail-ballast"]);
    mesh(g, t.ties, mats["rail-tie"]);
    mesh(g, t.rails, mats["rail-steel"]);
    return g;
  };
  const setTrack = (g: THREE.Group, t: TrackGeo): void => {
    [t.ballast, t.ties, t.rails].forEach((x, i) => ((g.children[i] as THREE.Mesh).geometry = x));
  };
  const arrowGeo = geo(new THREE.ConeGeometry(0.75, 1.5, 4).rotateX(Math.PI));
  const discGeo = geo(new THREE.CylinderGeometry(0.5, 0.5, 0.18, 16).rotateX(Math.PI / 2));
  const moundGeo = geo(new THREE.CylinderGeometry(3.1, 4.6, 9, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2));
  const portalGeo = geo(new THREE.CircleGeometry(2.1, 20, 0, Math.PI).scale(0.85, 1.5, 1));
  const archGeo = geo(new THREE.RingGeometry(2.1, 2.6, 20, 1, 0, Math.PI).scale(0.85, 1.45, 1));

  function makeSlot(): Slot {
    const g = new THREE.Group();
    const run = trackGroup(tracks.run);
    const tail = trackGroup(tracks.ext);
    tail.position.z = EXT;
    const fan = new THREE.Group();
    fan.position.z = -RUN;
    const fans: THREE.Group[] = [], exts: THREE.Group[] = [], buffers: THREE.Group[] = [], glows: THREE.Mesh[] = [], lamps: THREE.Mesh[] = [];
    for (const b of BRANCHES) {
      const f = trackGroup(tracks.fans[b]!);
      f.position.y = b === 1 ? 0.004 : 0; // ba nhánh chồng nhau ở ghi: tránh nhấp nháy
      fan.add(f);
      fans.push(f);
      const e = trackGroup(tracks.ext);
      fan.add(e);
      exts.push(e);
      const bu = new THREE.Group();
      box(bu, mats["rail-steel"], 0.2, 1.2, 0.2, -0.6, 0.6, -0.2);
      box(bu, mats["rail-steel"], 0.2, 1.2, 0.2, 0.6, 0.6, -0.2);
      box(bu, mats["rail-train-trim"], 2.3, 0.5, 0.3, 0, 1.05, 0);
      for (const x of [-0.75, 0, 0.75]) box(bu, mats.danger, 0.34, 0.52, 0.32, x, 1.05, 0);
      fan.add(bu);
      buffers.push(bu);
      const gl = mesh(fan, tracks.glows[b]!, matGlow);
      glows.push(gl);
      // đèn hiệu bên phải mỗi nhánh
      const post = new THREE.Group();
      box(post, mats["rail-steel"], 0.16, 2.9, 0.16, 0, 1.45, 0);
      lamps.push(mesh(post, discGeo, mats["rail-steel"], 0, 3, 0));
      fan.add(post);
    }
    const blades = new THREE.Group();
    for (const x of [-0.4, 0.4]) box(blades, mats["rail-train-roof"], 0.1, 0.14, 3.4, x, 0.28, -1.7);
    fan.add(blades);
    const arrow = new THREE.Group();
    mesh(arrow, arrowGeo, matArrow);
    fan.add(arrow);
    const tunnel = new THREE.Group();
    tunnel.position.z = -17;
    mesh(tunnel, moundGeo, mats["rail-tree"]);
    for (const z of [4.52, -4.52]) {
      const p = mesh(tunnel, portalGeo, matHole, 0, 0, z);
      const a = mesh(tunnel, archGeo, mats["rail-platform"], 0, 0, z + Math.sign(z) * 0.03);
      if (z < 0) p.rotation.y = a.rotation.y = Math.PI;
    }
    g.add(run, tail, fan, tunnel);
    g.visible = false;
    world.add(g);
    return { g, run, tail, fan, fans, exts, buffers, glows, lamps, blades, arrow, tunnel, grow: 1 };
  }
  const slots = Array.from({ length: 4 }, makeSlot);

  /** Đặt vật thể của kho theo độ rộng nhánh hiện tại. */
  function placeSlot(s: Slot): void {
    setTrack(s.run, tracks.run);
    setTrack(s.tail, tracks.ext);
    BRANCHES.forEach((b) => {
      const x = (b - 1) * spread;
      setTrack(s.fans[b]!, tracks.fans[b]!);
      setTrack(s.exts[b]!, tracks.ext);
      s.exts[b]!.position.set(x, 0, -FAN);
      s.buffers[b]!.position.set(offsetAt(b, BUFFER, spread), 0, -BUFFER);
      s.glows[b]!.geometry = tracks.glows[b]!;
      s.lamps[b]!.parent!.position.set(x + 2, 0, -FAN);
    });
  }

  // ---------------------------------------------------------------- nhà ga
  const station = new THREE.Group();
  box(station, mats["rail-platform"], 5, 0.8, 17, 4, 0.4, 0);
  box(station, mats["rail-train-trim"], 0.22, 0.04, 17, 1.8, 0.82, 0);
  box(station, mats["rail-train-roof"], 2.8, 2.6, 9, 4.8, 2.1, 0);
  for (const z of [-3, -1, 1, 3]) box(station, matWindow, 0.06, 0.9, 1.1, 3.38, 2.3, z);
  for (const x of [4.1, 5.5]) box(station, matWindow, 0.8, 0.9, 0.06, x, 2.3, 4.52);
  const eave = box(station, mats["rail-roof"], 5, 0.22, 11.5, 4, 3.6, 0);
  eave.rotation.z = -0.06;
  for (const z of [-5, 0, 5]) box(station, mats["rail-steel"], 0.16, 2.8, 0.16, 2.2, 2.2, z);
  box(station, mats["rail-roof"], 1.8, 1.7, 1.8, 4.8, 4.3, 0);
  mesh(station, discGeo, mats["rail-lamp"], 4.8, 4.45, 0.95);
  station.visible = false;
  world.add(station);

  // ---------------------------------------------------------------- trạng thái
  let segs: Segment[] = [];
  let D = 0;
  let motion: Motion = { kind: "run", t: 0, branch: null, hit: false };
  /** Đang lùi từ đường cụt về đường chính. */
  let back: { seg: Segment; from: number; t: number; correct: Branch } | null = null;
  let derailed: { seg: Segment; correct: Branch } | null = null;
  let camX = 0;
  let shift = 0;
  let glow = 0;
  let glowBranch: Branch = 1;
  let shake = 0;
  let crash = 0;
  let smokeIn = 0;
  let clock = 0;
  let cellKey = "";
  /** Ô không đặt cây vì có đường ray đi qua — đã bỏ thì không mọc lại trước mắt. */
  let blocked = new Set<string>();
  const bits = (n: number): Bit[] =>
    Array.from({ length: n }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 1, spin: 0 }));
  const smoke = bits(SMOKE), confetti = bits(CONFETTI);
  let nextSmoke = 0;

  const seg = (): Segment => segs.at(-1)!;
  const segAt = (d: number): Segment => {
    for (let i = segs.length - 1; i > 0; i--) if (d >= segs[i]!.d0) return segs[i]!;
    return segs[0]!;
  };
  function pointAt(d: number, out: THREE.Vector3): THREE.Vector3 {
    const g = segAt(d);
    const s = d - g.d0;
    return out.set(g.x + (g.taken === null ? 0 : offsetAt(g.taken, s - RUN, spread)), 0, g.z - s);
  }

  /** Vị trí ngang ở cuối nhánh thông. */
  const exitX = (g: Segment): number => g.x + (g.open === null ? 0 : (g.open - 1) * spread);

  function addSegment(): void {
    const prev = segs.at(-1);
    const x = prev ? exitX(prev) : 0;
    if (segs.length >= slots.length) segs.shift()!.slot.g.visible = false;
    const slot = slots.find((s) => !segs.some((g) => g.slot === s))!;
    segs.push({ d0: prev ? prev.d0 + SEG_LEN : 0, x, z: prev ? prev.z - SEG_LEN : 0, taken: null, open: null, slot });
    slot.g.position.set(x, 0, seg().z);
    slot.g.visible = true;
    slot.tail.visible = !prev;
    slot.tunnel.visible = false;
    slot.fan.visible = true;
    slot.grow = prev && !calm ? 0 : 1;
    slot.arrow.visible = false;
    for (const b of BRANCHES) {
      slot.exts[b]!.visible = true;
      slot.buffers[b]!.visible = false;
      slot.glows[b]!.visible = false;
      slot.lamps[b]!.material = mats["rail-steel"];
    }
    if (prev?.open != null) prev.slot.exts[prev.open]!.visible = false; // đoạn mới nằm đúng chỗ đó
    cellKey = "";
  }
  /** Nhánh `open` thông (đèn xanh), các nhánh khác thành đường cụt. */
  function decide(g: Segment, open: Branch, chosen: Branch | null): void {
    g.open = open;
    for (const b of BRANCHES) {
      g.slot.exts[b]!.visible = b === open;
      g.slot.buffers[b]!.visible = b !== open;
      g.slot.lamps[b]!.material = b === open ? mats.success : b === chosen ? mats.danger : mats["rail-steel"];
    }
    g.slot.arrow.visible = false;
  }

  /** Đổi cỡ khung: độ rộng nhánh, vị trí các đoạn, camera. */
  function layout(): void {
    // hai nhánh bên nằm dưới biển trái / phải khi tàu tới ghi
    const depth = CAM.z + FAN;
    const half = depth * Math.tan((FOV * Math.PI) / 360) * (W / H);
    const row = Math.min(1, SIGN_ROW_PX / W);
    const want = Math.min(10, Math.max(4.2, half * row * (2 / 3)));
    if (Math.abs(want - spread) > 0.05 || !segs.length) {
      spread = want;
      const old = tracks;
      tracks = buildTracks(spread);
      for (const s of slots) placeSlot(s);
      old.dispose();
      segs.forEach((g, i) => {
        const p = segs[i - 1];
        if (p) g.x = exitX(p);
        g.slot.g.position.x = g.x;
      });
      cellKey = "";
    }
    if (segs.length) update(0);
  }

  // ---------------------------------------------------------------- cây, nhà, vạch cỏ (ô lưới quanh tàu)
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const V = new THREE.Vector3();
  const S = new THREE.Vector3();
  const push = (o: THREE.InstancedMesh, x: number, y: number, z: number, scale: number, rot = 0): void => {
    if (o.count >= o.instanceMatrix.count) return;
    o.setMatrixAt(o.count++, M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, rot), S.setScalar(scale)));
  };
  function nearTrack(x: number, z: number): boolean {
    if (station.visible && Math.abs(x - station.position.x - 3) < 8 && Math.abs(z - station.position.z) < 13) return true;
    return segs.some((g) => {
      const s = g.z - z;
      if (s < (g.slot.tail.visible ? -EXT : 0) || s > SEG_LEN + EXT) return false;
      if (s < RUN) return Math.abs(x - g.x) < (s > 8 && s < 27 ? 6 : 3.4);
      return BRANCHES.some((b) => Math.abs(x - g.x - offsetAt(b, s - RUN, spread)) < 3.4);
    });
  }
  function scatter(hx: number, hz: number): void {
    const ci = Math.round(hx / CELL), cj = Math.round(hz / CELL);
    const key = `${ci}:${cj}`;
    if (key === cellKey) return;
    cellKey = key;
    const all = [stripes, trunks, pines, rounds, shades, houses, roofs, panes];
    for (const o of all) o.count = 0;
    const k0 = Math.floor(hz / (STRIPE * 2));
    for (let k = 1; k >= -9; k--) push(stripes, hx, 0.005, (k0 + k) * STRIPE * 2, 1);
    for (let j = cj + 3; j > cj - 20; j--)
      for (let i = ci - 12; i <= ci + 12; i++) {
        const h = hash(i, j);
        if (h > 0.42) continue;
        const id = `${i}:${j}`;
        if (blocked.has(id)) continue;
        const x = (i + 0.2 + 0.6 * hash(i + 9, j)) * CELL, z = (j + 0.2 + 0.6 * hash(i, j + 9)) * CELL;
        if (nearTrack(x, z)) {
          blocked.add(id);
          continue;
        }
        const size = 0.8 + 0.9 * hash(i + 3, j + 5), rot = hash(i + 5, j) * 6;
        if (h < 0.035) {
          push(houses, x, 0, z, 1.15, (rot - 3) * 0.12);
          push(roofs, x, 0, z, 1.15, (rot - 3) * 0.12);
          push(panes, x, 0, z, 1.15, (rot - 3) * 0.12);
          continue;
        }
        push(trunks, x, 0, z, size);
        push(shades, x, 0, z, size);
        push(h < 0.2 ? pines : rounds, x, 0, z, size, rot);
      }
    for (const o of all) o.instanceMatrix.needsUpdate = true;
    if (blocked.size > 3000) blocked = new Set([...blocked].slice(-1500));
  }

  // ---------------------------------------------------------------- hạt
  function puff(x: number, y: number, z: number, speed: number, size: number): void {
    const b = smoke[nextSmoke++ % SMOKE]!;
    const a = Math.random() * Math.PI * 2;
    b.on = true;
    b.p.set(x, y, z);
    b.v.set(Math.cos(a) * speed, 1.6 + Math.random() * speed * 0.6, Math.sin(a) * speed);
    b.life = b.max = 0.9 + Math.random() * 0.4;
    b.size = size;
  }
  function party(x: number, z: number): void {
    for (const b of confetti) {
      b.on = true;
      b.p.set(x + (Math.random() - 0.5) * 13, 1 + Math.random() * 2, z - 3 + (Math.random() - 0.5) * 10);
      b.v.set((Math.random() - 0.5) * 5, 7 + Math.random() * 7, (Math.random() - 0.5) * 5);
      b.life = b.max = 2 + Math.random();
      b.size = 0.8 + Math.random() * 0.7;
      b.spin = Math.random() * 12;
    }
  }
  const E = new THREE.Euler();
  function stepBits(list: Bit[], o: THREE.InstancedMesh, dt: number, paper: boolean): void {
    let n = 0;
    for (const b of list) {
      if (!b.on) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.on = false;
        continue;
      }
      b.p.addScaledVector(b.v, dt);
      if (paper) b.v.y -= 9 * dt;
      const k = b.life / b.max;
      S.setScalar(paper ? b.size : b.size * (1.5 - k) * Math.min(1, k * 3));
      o.setMatrixAt(n++, M.compose(b.p, paper ? Q.setFromEuler(E.set(b.spin + b.life * 7, b.spin * 2 + b.life * 5, 0)) : Q.identity(), S));
    }
    o.count = n;
    if (n) o.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- mỗi khung hình
  const front = new THREE.Vector3(), rear = new THREE.Vector3(), head = new THREE.Vector3();

  function finishBack(): void {
    if (!back) return;
    back.seg.taken = back.correct;
    back = null;
  }

  /** Quãng đường tàu cần tới theo session. */
  function target(dt: number): number {
    const g = seg();
    const ms = dt * 1000;
    if (motion.kind === "run") return g.d0 + RUN * clamp01(opts.state().progress);
    if (motion.kind === "pass") {
      motion.t = Math.min(1, motion.t + ms / PASS_MS);
      return g.d0 + RUN + FAN * motion.t;
    }
    if (motion.kind === "derail") return g.d0 + RUN + (motion.branch === null ? -0.8 : BUFFER - 0.35);
    motion.t = Math.min(1, motion.t + ms / ARRIVE_MS);
    return g.d0 + SEG_LEN + ARRIVE_LEN * (1 - (1 - motion.t) ** 2);
  }

  function update(dt: number): void {
    if (!segs.length) return;
    clock += dt;
    if (back) {
      // lùi qua ghi cho tới khi cả đoàn nằm trên đường chính rồi mới chạy tiếp vào nhánh đúng
      back.t = Math.min(1, back.t + dt / REVERSE_S);
      D = back.from + (back.seg.d0 + RUN - 0.5 - back.from) * smooth(back.t);
      if (back.t >= 1) finishBack();
    } else {
      const goal = target(dt);
      const speed = Math.min(75, (goal - D) / 0.16);
      D = Math.max(D, Math.min(goal, D + speed * dt));
      if (motion.kind === "derail" && !motion.hit && goal - D < 0.6) {
        motion.hit = true;
        pointAt(D, head);
        if (motion.branch !== null && !calm) {
          shake = 1;
          crash = 1;
          for (let i = 0; i < 16; i++) puff(head.x, 0.6, head.z - 0.5, 4.5, 0.75);
        }
      }
      if (motion.kind === "arrive" && !motion.hit && motion.t > 0.55) {
        motion.hit = true;
        pointAt(D, head);
        if (!calm) party(head.x, head.z);
      }
    }

    // các toa bám đường
    for (let i = 0; i < CARS; i++) {
      const d = D - i * (CAR + GAP);
      pointAt(d - CAR * 0.12, front);
      pointAt(d - CAR * 0.88, rear);
      const c = train[i]!;
      c.position.set((front.x + rear.x) / 2, 0, (front.z + rear.z) / 2);
      const yaw = Math.atan2(rear.x - front.x, rear.z - front.z);
      // nghiêng vào phía trong khúc cua
      const bend = calm ? 0 : THREE.MathUtils.clamp((yaw - (c.userData.yaw ?? yaw)) * (dt > 0 ? 0.035 / dt : 0), -0.12, 0.12);
      c.userData.yaw = yaw;
      c.userData.roll = (c.userData.roll ?? 0) + (bend - (c.userData.roll ?? 0)) * Math.min(1, dt * 10);
      c.rotation.set(0, yaw, c.userData.roll as number);
    }
    const loco = train[0]!;
    crash += ((motion.kind === "derail" && motion.branch !== null && motion.hit ? 1 : 0) - crash) * Math.min(1, dt * 14);
    loco.rotation.x = -0.1 * crash;
    loco.rotation.z += 0.12 * crash;

    pointAt(D, head);
    world.position.set(-head.x, 0, -head.z);
    scatter(head.x, head.z);

    // ghi, mũi tên, vệt sáng của nhánh đang chọn
    const st = opts.state();
    const g = seg();
    const sel = motion.kind === "run" ? st.selected : null;
    if (sel !== null) glowBranch = sel;
    glow += ((sel !== null ? 1 : 0) - glow) * Math.min(1, dt * 12);
    matGlow.opacity = 0.8 * glow;
    for (const b of BRANCHES) {
      g.slot.glows[b]!.visible = glow > 0.02 && b === glowBranch;
      if (motion.kind === "run") g.slot.lamps[b]!.material = b === sel ? mats.primary : mats["rail-steel"];
    }
    const aim = motion.kind === "run" ? (sel === null ? 0 : -(sel - 1) * 0.16) : g.slot.blades.rotation.y;
    g.slot.blades.rotation.y += (aim - g.slot.blades.rotation.y) * Math.min(1, dt * 16);
    const arrow = g.slot.arrow;
    arrow.visible = sel !== null;
    if (sel !== null) {
      const ax = offsetAt(sel, FAN - 2, spread);
      arrow.position.set(arrow.position.x + (ax - arrow.position.x) * Math.min(1, dt * 14 + (glow < 0.1 ? 1 : 0)), 3.6 + (calm ? 0 : Math.sin(clock * 5) * 0.25), -(FAN - 2));
      arrow.rotation.y = calm ? 0 : clock * 1.5;
    }
    for (const x of segs) {
      const s = x.slot;
      s.grow = Math.min(1, s.grow + dt * 2.2);
      const k = smooth(s.grow);
      s.fan.scale.x = Math.max(0.02, k);
      s.tunnel.scale.y = Math.max(0.02, k);
    }

    // khói ống khói
    smokeIn -= dt;
    const still = (motion.kind === "derail" && motion.hit) || (motion.kind === "arrive" && motion.t > 0.8);
    if (!calm && dt > 0 && !still && smokeIn <= 0) {
      smokeIn = 0.17;
      const a = loco.rotation.y;
      puff(loco.position.x - Math.sin(a) * 0.8, 2.5, loco.position.z - Math.cos(a) * 0.8, 0.35, 0.42);
    }
    stepBits(smoke, smokeMesh, dt, false);
    stepBits(confetti, confettiMesh, dt, true);

    // đèn pha + camera
    beam.position.set(0, 2, -0.5);
    beam.target.position.set(-Math.sin(loco.rotation.y) * 14, 0, -14);
    camX += (head.x - camX) * (dt > 0 ? Math.min(1, dt * 4.5) : 0);
    const down = motion.kind === "derail" ? 1 : 0;
    shift += (down - shift) * Math.min(1, dt * 5);
    shake = Math.max(0, shake - dt * 2.6);
    const jx = shake ? (Math.random() - 0.5) * shake * 0.5 : 0, jy = shake ? (Math.random() - 0.5) * shake * 0.5 : 0;
    const cx = camX - head.x;
    camera.position.set(cx + CAM.x + jx, CAM.y + jy, CAM.z);
    camera.lookAt(cx * 0.6 + jx, jy, CAM.aim);
    if (shift > 0.002) camera.setViewOffset(W, H, 0, shift * DERAIL_SHIFT * H, W, H);
    else if (camera.view?.enabled) camera.clearViewOffset();
  }

  function begin(kind: Motion["kind"], branch: Branch | null): void {
    motion = { kind, t: 0, branch, hit: false };
  }

  ready = true;
  applyTheme();
  layout();

  return {
    reset() {
      for (const s of slots) s.g.visible = false;
      segs = [];
      D = camX = shift = glow = shake = crash = 0;
      back = derailed = null;
      blocked.clear();
      cellKey = "";
      station.visible = false;
      for (const b of [...smoke, ...confetti]) b.on = false;
      for (const c of train) c.userData = {};
      begin("run", null);
      addSegment();
      update(0);
      // số geometry / texture đang giữ trên GPU — kiểm tra rò rỉ qua nhiều ván
      host.canvas.dataset.gpu = `${host.renderer.info.memory.geometries}/${host.renderer.info.memory.textures}`;
    },
    junction(newLeg) {
      if (motion.kind === "run") return; // ngã rẽ đầu tiên: reset() đã dựng
      resolve();
      begin("run", null);
      addSegment();
      seg().slot.tunnel.visible = newLeg;
    },
    pass(b) {
      finishBack();
      const g = seg();
      g.taken = b;
      decide(g, b, b);
      begin("pass", b);
    },
    derail(b, correct) {
      finishBack();
      const g = seg();
      g.taken = b;
      decide(g, correct, b);
      derailed = { seg: g, correct };
      begin("derail", b);
    },
    arrive() {
      resolve();
      const g = seg();
      begin("arrive", null);
      station.position.set(exitX(g), 0, g.z - SEG_LEN - ARRIVE_LEN + 4);
      station.visible = true;
      cellKey = "";
    },
    pause() {
      host.pause();
    },
    resume() {
      last = 0;
      host.start();
    },
    dispose() {
      tracks.dispose();
      for (const o of instanced) o.dispose();
      for (const x of geos) x.dispose();
      for (const m of [...Object.values(mats), matWindow, matHill, matShade, matGlow, matArrow, matSmoke, matBeam, matConfetti, matHole]) m.dispose();
      host.dispose();
    },
  };

  /** Sau khi trật ray: cho tàu lùi về ghi; nhánh đúng thành đường chính. */
  function resolve(): void {
    if (!derailed) return;
    const { seg: g, correct } = derailed;
    derailed = null;
    if (g.taken === null) g.taken = correct;
    else back = { seg: g, from: D, t: 0, correct };
  }
}
