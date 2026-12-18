// Cảnh 3D của Cửa hàng 数え (plan/cua-hang-dem Q4). Chỉ được tải bằng import() động trên trang game
// (three ~ 130KB gzip không lọt vào trang khác). Cảnh chỉ là lớp trình bày: chạm vật → onPick → controller gọi
// đúng hàm của lõi game (session.ts) như nút DOM.
import * as THREE from "three";
import type { ShopModel } from "../../schemas.ts";
import { mulberry32 } from "../../quiz/random.ts";
import { parseRuby } from "../../ruby.ts";
import { reducedMotion } from "../common/env.ts";
import { createHost } from "../common/three-host.ts";
import { BASKET, ITEM_SIZE, SHELF, STOCK_CELL, type Spot, basketSpots, sellSpots, stockSpots } from "./layout.ts";
import type { Mood } from "./mood.ts";
import { buildModel, disposeMaterials } from "./models.ts";

export interface ShelfEntry {
  id: string;
  model: ShopModel;
  /** Tên món dạng ruby {漢字|かな} — nhãn dưới ô kệ (công tắc Furigana ẩn rt bằng CSS). */
  label: string;
}
export interface PickEvent {
  itemId: string;
  from: "shelf" | "basket";
}
export interface SceneOptions {
  /** WebGL mất context / lỗi → controller chuyển về giao diện 2D. */
  onFail: () => void;
  onPick: (e: PickEvent) => void;
  /** Khung cảnh đổi kích thước → controller đặt lại bong bóng thoại theo `bubbleAnchor()`. */
  onLayout?: () => void;
}
export interface ShopScene {
  showSell(shelf: ShelfEntry[], basket: ReadonlyMap<string, number>): void;
  /** Vẽ lại giỏ; `flyFrom` = id món vừa thêm → vật bay từ kệ vào giỏ. */
  updateBasket(basket: ReadonlyMap<string, number>, flyFrom?: string): void;
  showStock(model: ShopModel, n: number, seed: number): void;
  showCounter(model: ShopModel): void;
  showPay(lines: { model: ShopModel; n: number }[]): void;
  /** Khách mới bước vào (màu áo theo `variant`). */
  customer(variant: number): void;
  react(ok: boolean): void;
  /** Chỗ neo bong bóng thoại: cạnh phải ngực khách (chỗ đứng hẳn sau khi đi vào), trước mặt quầy, không che kệ;
   *  tỉ lệ 0–1 của khung cảnh. */
  bubbleAnchor(): { x: number; y: number };
  /** Giữa miệng giỏ trên quầy (nhãn đếm to nổi lên ở đây), tỉ lệ 0–1 của khung cảnh. */
  basketAnchor(): { x: number; y: number };
  /** Nét mặt khách theo kiên nhẫn (plan/cua-hang-dem-v2 Q4). */
  setMood(mood: Mood): void;
  /** Tạm dừng / tiếp tục vòng vẽ (game tạm dừng). */
  pause(): void;
  resume(): void;
  dispose(): void;
}

export { webglAvailable } from "../common/env.ts";

// Màu khung cảnh (vật liệu 3D, không phải màu giao diện)
const SCENE = { floor: 0xd9c7a8, wall: 0xf3ead8, wood: 0xb8834f, woodDark: 0x8a5a33, counter: 0x7a9e7e, counterTop: 0xe9dcc0, basket: 0xc98d4f, skin: 0xf1c7a1, hair: 0x3b2a20 };
const SHIRTS = [0x3f7cc9, 0xd94a3d, 0x5aa04a, 0x8a5cc2, 0xf29a2e, 0x2f9e95];

interface Tween {
  obj: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t0: number;
  dur: number;
  arc: number;
}

export function createShopScene(container: HTMLElement, opts: SceneOptions): ShopScene {
  const camera = new THREE.PerspectiveCamera(38, 16 / 10, 0.1, 50);
  const target = new THREE.Vector3(0, 1.4, 0);
  /** Vị trí camera theo khung (onResize); khung hình nào cũng "thở" nhẹ quanh điểm này để cảnh không đứng im
   *  (người xem thấy cửa hàng đang sống; video quay từng khung cũng không bị gate coi là khựng). Tắt khi giảm chuyển động. */
  const camBase = new THREE.Vector3(0, 2.5, 6.4);
  const calm = reducedMotion();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.6);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 6, 5);
  let ready = false;
  const host = createHost(container, camera, {
    onFail: opts.onFail,
    canvasClass: "shop-canvas",
    onTheme: (dark) => {
      hemi.intensity = dark ? 1.1 : 1.6;
      sun.intensity = dark ? 1.1 : 1.6;
    },
    onResize: (w, h) => {
      camera.aspect = w / h;
      // màn hẹp: lùi camera để thấy đủ bề ngang kệ + quầy
      const dist = 6.4 * Math.max(1, 1.55 / camera.aspect);
      camBase.set(0, 2.5 + (dist - 6.4) * 0.25, dist);
      camera.position.copy(camBase);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      if (ready) {
        positionLabels();
        opts.onLayout?.();
      }
    },
    onFrame: (now) => frame(now),
  });
  const { scene, canvas } = host;
  scene.add(hemi, sun);
  const labels = document.createElement("div");
  labels.className = "shop-labels";
  labels.setAttribute("aria-hidden", "true");
  container.append(labels);

  // --- khung cảnh tĩnh: sàn, tường, kệ, quầy, giỏ
  const std = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 });
  const mFloor = std(SCENE.floor), mWall = std(SCENE.wall), mWood = std(SCENE.wood), mWoodDark = std(SCENE.woodDark);
  const mCounter = std(SCENE.counter), mCounterTop = std(SCENE.counterTop), mBasket = std(SCENE.basket);
  const staticMats = [mFloor, mWall, mWood, mWoodDark, mCounter, mCounterTop, mBasket];
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    scene.add(me);
    return me;
  };
  add(new THREE.BoxGeometry(14, 0.1, 10), mFloor, 0, -0.05, 0);
  add(new THREE.BoxGeometry(14, 6, 0.1), mWall, 0, 3, -1.6);
  for (const y of SHELF.tiers) add(new THREE.BoxGeometry(SHELF.width + 0.3, 0.08, SHELF.depth), mWood, 0, y - 0.04, SHELF.z);
  for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.1, 2.9, SHELF.depth), mWoodDark, x * (SHELF.width / 2 + 0.2), 1.45, SHELF.z);
  add(new THREE.BoxGeometry(SHELF.width + 0.5, 2.9, 0.06), mWoodDark, 0, 1.45, SHELF.z - SHELF.depth / 2);
  add(new THREE.BoxGeometry(5.6, 0.86, 0.7), mCounter, 0, 0.43, BASKET.z);
  add(new THREE.BoxGeometry(5.8, 0.08, 0.8), mCounterTop, 0, 0.9, BASKET.z);
  const bw = BASKET.cell * 5 + 0.12, bd = 0.5;
  add(new THREE.BoxGeometry(bw, 0.03, bd), mBasket, BASKET.x, BASKET.y - 0.035, BASKET.z);
  for (const [w, d, x, z] of [[bw, 0.03, 0, bd / 2], [bw, 0.03, 0, -bd / 2], [0.03, bd, bw / 2, 0], [0.03, bd, -bw / 2, 0]] as const)
    add(new THREE.BoxGeometry(w, 0.16, d), mBasket, BASKET.x + x, BASKET.y + 0.05, BASKET.z + z);

  // --- khách
  const shirtMat = std(SHIRTS[0]!);
  const person = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.1, 10), shirtMat);
  body.position.y = 1.0;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), std(SCENE.skin));
  head.position.y = 1.8;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(SCENE.hair));
  hair.position.y = 1.84;
  const eyes = new THREE.Group();
  for (const x of [-0.09, 0.09]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), std(0x26282b));
    e.position.set(x, 1.82, 0.25);
    eyes.add(e);
  }
  // nét mặt: miệng cười / thẳng / mếu + lông mày khi bực (khối cơ bản, cùng kiểu low-poly)
  const mFace = std(0x26282b);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 4, 10, Math.PI), mFace);
  smile.position.set(0, 1.74, 0.255);
  smile.rotation.z = Math.PI;
  const flat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.02), mFace);
  flat.position.set(0, 1.71, 0.265);
  const frown = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 4, 10, Math.PI), mFace);
  frown.position.set(0, 1.67, 0.262);
  const brows = new THREE.Group();
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.02), mFace);
    b.position.set(sx * 0.09, 1.9, 0.245);
    b.rotation.z = sx * -0.45;
    brows.add(b);
  }
  const faces: Record<Mood, THREE.Object3D[]> = { happy: [smile], neutral: [flat], angry: [frown, brows] };
  let mood: Mood = "happy";
  const showMood = (m: Mood): void => {
    mood = m;
    for (const [k, objs] of Object.entries(faces)) for (const o of objs) o.visible = k === m;
  };
  showMood("happy");
  person.add(body, head, hair, eyes, smile, flat, frown, brows);
  person.position.set(-4.2, 0, 2.1);
  person.scale.setScalar(0.9);
  person.rotation.y = 0.35;
  scene.add(person);

  // --- nhóm động: vật trên kệ / quầy, vật trong giỏ
  const stage = new THREE.Group();
  const basketGroup = new THREE.Group();
  scene.add(stage, basketGroup);
  let spin: THREE.Object3D | null = null;
  let shelfSpots = new Map<string, Spot>();
  let shelfModels = new Map<string, ShopModel>();
  let labelSpots: { el: HTMLElement; pos: THREE.Vector3 }[] = [];
  const tweens: Tween[] = [];
  let personTween: { from: number; to: number; t0: number } | null = null;
  let reaction: { ok: boolean; t0: number } | null = null;

  const disposeTree = (g: THREE.Object3D): void => {
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  };
  const clear = (g: THREE.Group): void => {
    for (const ch of [...g.children]) {
      disposeTree(ch);
      g.remove(ch);
    }
  };
  const place = (model: ShopModel, spot: Spot, size: number, pick?: { itemId: string; from: "shelf" | "basket" }): THREE.Group => {
    const m = buildModel(model, size);
    m.position.set(spot.x, spot.y, spot.z);
    m.rotation.y = spot.rot;
    if (pick) m.userData.pick = pick;
    return m;
  };
  const setLabels = (entries: { text: string; pos: THREE.Vector3 }[]): void => {
    labels.replaceChildren();
    labelSpots = entries.map(({ text, pos }) => {
      const el = document.createElement("span");
      el.className = "shop-label";
      el.lang = "ja";
      for (const s of parseRuby(text)) {
        if (!s.reading) {
          el.append(s.text);
          continue;
        }
        const r = document.createElement("ruby");
        const rt = document.createElement("rt");
        rt.textContent = s.reading;
        r.append(s.text, rt);
        el.append(r);
      }
      labels.append(el);
      return { el, pos };
    });
    positionLabels();
  };
  const positionLabels = (): void => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const { el, pos } of labelSpots) {
      const p = pos.clone().project(camera);
      el.style.left = `${((p.x + 1) / 2) * w}px`;
      el.style.top = `${((1 - p.y) / 2) * h}px`;
    }
  };

  ready = true;
  positionLabels();

  // --- chạm / click chọn vật (bỏ qua khi kéo)
  const raycaster = new THREE.Raycaster();
  let down: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent): void => {
    down = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: PointerEvent): void => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    down = null;
    const r = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    for (const hit of raycaster.intersectObjects([...stage.children, ...basketGroup.children], true)) {
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.pick) o = o.parent;
      if (o?.userData.pick) {
        opts.onPick(o.userData.pick as PickEvent);
        return;
      }
    }
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  // --- vòng vẽ (host lo dừng khi ẩn tab / ra khỏi màn hình)
  const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  function frame(now: number): void {
    // camera trôi vòng tròn chậm (chu kỳ ~8 s, tốc độ đều) cho cảnh có sức sống; nhãn tên món bám theo.
    // Dời cả điểm nhìn: chỉ dời camera mà nhìn cố định thì kệ hàng gần như đứng yên trên màn hình.
    if (!calm && ready) {
      const dx = Math.sin(now / 1300) * 0.22, dy = Math.cos(now / 1300) * 0.22;
      camera.position.set(camBase.x + dx, camBase.y + dy, camBase.z);
      camera.lookAt(target.x + dx, target.y + dy, target.z);
      positionLabels();
    }
    // khách đi vào + nhún nhẹ
    if (personTween) {
      const t = Math.min(1, (now - personTween.t0) / 700);
      person.position.x = personTween.from + (personTween.to - personTween.from) * ease(t);
      if (t >= 1) personTween = null;
    }
    let bob = Math.sin(now / 400) * 0.05;
    if (reaction) {
      const t = (now - reaction.t0) / 600;
      if (t >= 1) reaction = null;
      else if (reaction.ok) bob += Math.sin(t * Math.PI) * 0.35;
      else person.rotation.y = 0.35 + Math.sin(t * Math.PI * 6) * 0.25 * (1 - t);
    }
    if (!reaction) person.rotation.y = 0.35;
    // bực: gõ chân / nhún nhanh
    if (mood === "angry" && !reaction) bob += Math.abs(Math.sin(now / 110)) * 0.035;
    person.position.y = bob;
    if (spin) spin.rotation.y = now / 1500;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i]!;
      const t = Math.min(1, (now - tw.t0) / tw.dur);
      tw.obj.position.lerpVectors(tw.from, tw.to, ease(t));
      tw.obj.position.y += Math.sin(t * Math.PI) * tw.arc;
      if (t >= 1) tweens.splice(i, 1);
    }
  }
  host.start();

  const resetStage = (): void => {
    clear(stage);
    spin = null;
    setLabels([]);
  };

  const api: ShopScene = {
    showSell(shelf, basket) {
      resetStage();
      const spots = sellSpots(shelf.length);
      shelfSpots = new Map(shelf.map((s, i) => [s.id, spots[i]!]));
      shelfModels = new Map(shelf.map((s) => [s.id, s.model]));
      shelf.forEach((s, i) => stage.add(place(s.model, spots[i]!, ITEM_SIZE, { itemId: s.id, from: "shelf" })));
      setLabels(shelf.map((s, i) => ({ text: s.label, pos: new THREE.Vector3(spots[i]!.x, spots[i]!.y - 0.02, SHELF.z + SHELF.depth / 2) })));
      api.updateBasket(basket);
    },
    updateBasket(basket, flyFrom) {
      clear(basketGroup);
      const list = [...basket].flatMap(([id, n]) => Array.from({ length: n }, () => id));
      const spots = basketSpots(list.length);
      list.forEach((id, i) => {
        const model = shelfModels.get(id);
        if (!model) return;
        const m = place(model, spots[i]!, BASKET.cell * 0.95, { itemId: id, from: "basket" });
        basketGroup.add(m);
        const src = shelfSpots.get(id);
        if (flyFrom === id && src && i === list.lastIndexOf(id)) {
          const to = m.position.clone();
          tweens.push({ obj: m, from: new THREE.Vector3(src.x, src.y + 0.2, src.z), to, t0: performance.now(), dur: 420, arc: 0.6 });
          m.position.set(src.x, src.y + 0.2, src.z);
        }
      });
    },
    showStock(model, n, seed) {
      resetStage();
      clear(basketGroup);
      for (const spot of stockSpots(n, mulberry32(seed))) stage.add(place(model, spot, STOCK_CELL * 0.62));
    },
    showCounter(model) {
      resetStage();
      clear(basketGroup);
      const m = place(model, { x: 0, y: 0.94, z: BASKET.z - 0.1, rot: 0 }, 1.35);
      stage.add(m);
      spin = m;
    },
    showPay(lines) {
      resetStage();
      clear(basketGroup);
      let x = -1.6;
      for (const { model, n } of lines) {
        for (let i = 0; i < n; i++) {
          stage.add(place(model, { x: x + (i % 3) * 0.3, y: 0.94, z: BASKET.z - 0.15 + Math.floor(i / 3) * 0.3, rot: 0.3 }, 0.32));
        }
        x += 1.2;
      }
    },
    customer(variant) {
      shirtMat.color.setHex(SHIRTS[Math.abs(variant) % SHIRTS.length]!);
      personTween = { from: -4.4, to: -2.1, t0: performance.now() };
    },
    react(ok) {
      reaction = { ok, t0: performance.now() };
    },
    bubbleAnchor() {
      const x = personTween?.to ?? person.position.x;
      const p = new THREE.Vector3(x + 0.45, 1.0 * person.scale.y, person.position.z).project(camera);
      return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
    },
    basketAnchor() {
      const p = new THREE.Vector3(BASKET.x, BASKET.y + 0.25, BASKET.z).project(camera);
      return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
    },
    setMood(m) {
      if (m !== mood) showMood(m);
    },
    pause() {
      host.pause();
    },
    resume() {
      host.start();
    },
    dispose() {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      clear(stage);
      clear(basketGroup);
      for (const m of staticMats) m.dispose();
      mFace.dispose();
      disposeMaterials();
      host.dispose();
      labels.remove();
    },
  };
  return api;
}
