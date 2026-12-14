// Mẫu 3D low-poly tự dựng từ khối cơ bản của three (plan/cua-hang-dem D2, Q4): không file asset, không lo bản quyền.
// Mỗi mẫu đặt đáy ở y = 0, tâm ở gốc; cảnh tự chuẩn hóa kích thước (normalize). Màu vật liệu 3D khai báo ở
// bảng C dưới đây (không phải màu giao diện → không đi qua tokens.css).
import * as THREE from "three";
import type { ShopModel } from "../../schemas.ts";

const C = {
  red: 0xd94a3d, darkRed: 0x9e2a22, orange: 0xf29a2e, yellow: 0xf5c842, cream: 0xf7ecd2, white: 0xf4f4f2,
  pink: 0xf2a7b8, green: 0x5aa04a, darkGreen: 0x2f6b3a, leaf: 0x6dbb4a, brown: 0x8a5a33, darkBrown: 0x5b3a21,
  kraft: 0xc89a62, blue: 0x3f7cc9, navy: 0x2a3d66, sky: 0x8cc6ee, grey: 0x9aa0a6, darkGrey: 0x4a4f55,
  black: 0x26282b, wood: 0xd9b27c, tan: 0xc98d4f, purple: 0x8a5cc2, teal: 0x2f9e95,
} as const;

const materials = new Map<number, THREE.MeshStandardMaterial>();
function mat(color: number): THREE.MeshStandardMaterial {
  let m = materials.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, metalness: 0.05 });
    materials.set(color, m);
  }
  return m;
}

/** Giải phóng vật liệu dùng chung (khi rời trang). */
export function disposeMaterials(): void {
  for (const m of materials.values()) m.dispose();
  materials.clear();
}

type V3 = [number, number, number];
function mesh(geo: THREE.BufferGeometry, color: number, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale?: V3): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(...pos);
  m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  return m;
}
const box = (w: number, h: number, d: number, color: number, pos?: V3, rot?: V3): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, pos, rot);
const cyl = (rt: number, rb: number, h: number, color: number, pos?: V3, rot?: V3, seg = 10): THREE.Mesh =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color, pos, rot);
const ball = (r: number, color: number, pos?: V3, scale?: V3, seg = 10): THREE.Mesh => mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), color, pos, undefined, scale);
const cone = (r: number, h: number, color: number, pos?: V3, rot?: V3, seg = 8): THREE.Mesh => mesh(new THREE.ConeGeometry(r, h, seg), color, pos, rot);
const ring = (r: number, tube: number, color: number, pos?: V3, rot?: V3, arc = Math.PI * 2): THREE.Mesh =>
  mesh(new THREE.TorusGeometry(r, tube, 6, 16, arc), color, pos, rot);
const group = (...parts: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  g.add(...parts);
  return g;
};
const HALF_PI = Math.PI / 2;

/** Bút nằm ngang (thân lục giác, đầu nhọn). */
function stick(len: number, r: number, body: number, tip: number, end: number): THREE.Group {
  const g = group(
    cyl(r, r, len, body, [0, 0, 0], [0, 0, 0], 6),
    cone(r, r * 3, tip, [0, len / 2 + r * 1.5, 0], [0, 0, 0], 6),
    cyl(r, r, r * 2.4, end, [0, -len / 2 - r * 1.2, 0], [0, 0, 0], 6),
  );
  g.rotation.z = HALF_PI;
  g.position.y = r;
  return group(g);
}

/** Áo (thân + hai tay), dựng đứng như treo trên móc. */
function garment(color: number, len: number, extra: THREE.Object3D[] = []): THREE.Group {
  return group(
    box(0.46, len, 0.1, color, [0, len / 2, 0]),
    box(0.2, 0.36, 0.09, color, [-0.3, len - 0.2, 0], [0, 0, 0.6]),
    box(0.2, 0.36, 0.09, color, [0.3, len - 0.2, 0], [0, 0, -0.6]),
    ...extra,
  );
}

function animal(body: number, accent: number, ears: "dog" | "cat"): THREE.Group {
  const legs = [-0.18, 0.18].flatMap((x) => [-0.08, 0.08].map((z) => box(0.07, 0.2, 0.07, body, [x, 0.1, z])));
  const earParts =
    ears === "dog"
      ? [box(0.07, 0.14, 0.05, accent, [0.3, 0.5, -0.08], [0, 0, 0.3]), box(0.07, 0.14, 0.05, accent, [0.3, 0.5, 0.08], [0, 0, 0.3])]
      : [cone(0.05, 0.1, body, [0.32, 0.6, -0.07]), cone(0.05, 0.1, body, [0.32, 0.6, 0.07])];
  return group(
    ...legs,
    box(0.5, 0.22, 0.24, body, [0, 0.3, 0]),
    box(0.22, 0.2, 0.2, body, [0.32, 0.45, 0]),
    box(0.1, 0.07, 0.1, accent, [0.45, 0.4, 0]),
    ...earParts,
    cyl(0.025, 0.025, 0.24, accent, [-0.3, 0.42, 0], [0, 0, ears === "cat" ? 0.2 : 0.9]),
  );
}

const BUILDERS: Record<ShopModel, () => THREE.Group> = {
  apple: () => group(ball(0.3, C.red, [0, 0.3, 0], [1, 0.92, 1]), cyl(0.02, 0.02, 0.14, C.darkBrown, [0, 0.62, 0]), box(0.12, 0.02, 0.06, C.leaf, [0.07, 0.62, 0], [0, 0, 0.4])),
  mandarin: () => group(ball(0.3, C.orange, [0, 0.24, 0], [1, 0.78, 1]), cyl(0.05, 0.05, 0.04, C.darkGreen, [0, 0.48, 0]), box(0.1, 0.02, 0.05, C.leaf, [0.06, 0.49, 0])),
  egg: () => group(ball(0.22, C.cream, [0, 0.29, 0], [1, 1.32, 1])),
  cake: () =>
    group(
      mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 8, 1, false, 0, 1.1), C.cream, [0, 0.15, 0]),
      mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 8, 1, false, 0, 1.1), C.pink, [0, 0.33, 0]),
      ball(0.06, C.red, [0.14, 0.4, 0.2]),
    ),
  eraser: () => group(box(0.5, 0.16, 0.24, C.white, [0, 0.08, 0]), box(0.28, 0.17, 0.25, C.blue, [0.08, 0.085, 0])),
  box: () => group(box(0.5, 0.42, 0.42, C.kraft, [0, 0.21, 0]), box(0.08, 0.425, 0.425, C.tan, [0, 0.21, 0])),
  ball: () => {
    const g = group(mesh(new THREE.IcosahedronGeometry(0.3, 1), C.white, [0, 0.3, 0]));
    for (const [x, y, z] of [[0, 0.58, 0], [0.27, 0.3, 0.08], [-0.2, 0.36, 0.2], [0.05, 0.22, -0.28]] as V3[]) g.add(ball(0.07, C.black, [x, y, z], undefined, 6));
    return g;
  },
  pencil: () => stick(0.8, 0.05, C.yellow, C.wood, C.pink),
  pen: () => stick(0.8, 0.04, C.blue, C.white, C.navy),
  umbrella: () => group(cyl(0.015, 0.015, 0.8, C.darkGrey, [0, 0.5, 0]), cone(0.11, 0.7, C.navy, [0, 0.55, 0], [Math.PI, 0, 0]), ring(0.07, 0.02, C.brown, [0.07, 0.12, 0], [0, 0, Math.PI], Math.PI)),
  bottle: () =>
    group(cyl(0.12, 0.12, 0.45, C.brown, [0, 0.225, 0]), cyl(0.05, 0.11, 0.12, C.brown, [0, 0.5, 0]), cyl(0.045, 0.045, 0.14, C.brown, [0, 0.62, 0]), cyl(0.05, 0.05, 0.03, C.yellow, [0, 0.7, 0]), cyl(0.122, 0.122, 0.16, C.cream, [0, 0.22, 0])),
  necktie: () => group(box(0.12, 0.1, 0.05, C.darkRed, [0, 0.72, 0]), mesh(new THREE.ConeGeometry(0.13, 0.66, 4), C.red, [0, 0.34, 0], [Math.PI, Math.PI / 4, 0], [1, 1, 0.3])),
  trousers: () => group(box(0.42, 0.1, 0.14, C.navy, [0, 0.8, 0]), box(0.18, 0.75, 0.13, C.navy, [-0.11, 0.38, 0], [0, 0, 0.04]), box(0.18, 0.75, 0.13, C.navy, [0.11, 0.38, 0], [0, 0, -0.04])),
  stamp: () => group(box(0.3, 0.36, 0.02, C.white, [0, 0.18, 0], [-0.25, 0, 0]), box(0.22, 0.26, 0.025, C.red, [0, 0.185, 0.005], [-0.25, 0, 0])),
  ticket: () => group(box(0.56, 0.24, 0.02, C.yellow, [0, 0.12, 0], [-0.25, 0, 0]), box(0.04, 0.245, 0.025, C.orange, [0.16, 0.12, 0.003], [-0.25, 0, 0])),
  photo: () =>
    group(
      box(0.46, 0.36, 0.02, C.white, [0, 0.18, 0], [-0.25, 0, 0]),
      box(0.4, 0.15, 0.025, C.sky, [0, 0.24, 0.01], [-0.25, 0, 0]),
      box(0.4, 0.14, 0.025, C.green, [0, 0.1, 0.04], [-0.25, 0, 0]),
    ),
  postcard: () =>
    group(
      box(0.52, 0.34, 0.02, C.cream, [0, 0.17, 0], [-0.25, 0, 0]),
      box(0.09, 0.11, 0.025, C.red, [0.19, 0.26, 0], [-0.25, 0, 0]),
      box(0.26, 0.015, 0.025, C.grey, [-0.08, 0.16, 0.01], [-0.25, 0, 0]),
      box(0.26, 0.015, 0.025, C.grey, [-0.08, 0.1, 0.025], [-0.25, 0, 0]),
    ),
  shirt: () => garment(C.sky, 0.55, [box(0.2, 0.05, 0.11, C.white, [0, 0.54, 0.01])]),
  handkerchief: () => group(box(0.44, 0.04, 0.44, C.pink, [0, 0.02, 0]), box(0.44, 0.042, 0.08, C.white, [0, 0.021, 0.12]), box(0.08, 0.042, 0.44, C.white, [0.12, 0.022, 0])),
  car: () => {
    const g = group(box(0.86, 0.22, 0.42, C.red, [0, 0.2, 0]), box(0.46, 0.18, 0.38, C.white, [-0.05, 0.4, 0]), box(0.47, 0.12, 0.39, C.sky, [-0.05, 0.4, 0]));
    for (const x of [-0.27, 0.27]) for (const z of [-0.21, 0.21]) g.add(cyl(0.1, 0.1, 0.06, C.black, [x, 0.1, z], [HALF_PI, 0, 0], 10));
    return g;
  },
  bicycle: () =>
    group(
      ring(0.2, 0.025, C.black, [-0.3, 0.22, 0]),
      ring(0.2, 0.025, C.black, [0.3, 0.22, 0]),
      box(0.6, 0.04, 0.04, C.teal, [0, 0.3, 0], [0, 0, 0.2]),
      box(0.04, 0.34, 0.04, C.teal, [-0.04, 0.38, 0], [0, 0, -0.3]),
      box(0.04, 0.3, 0.04, C.teal, [0.26, 0.36, 0], [0, 0, 0.3]),
      box(0.16, 0.04, 0.08, C.black, [-0.1, 0.56, 0]),
      box(0.04, 0.04, 0.28, C.darkGrey, [0.2, 0.53, 0]),
    ),
  tv: () => group(box(0.74, 0.46, 0.06, C.black, [0, 0.36, 0]), box(0.66, 0.38, 0.065, C.blue, [0, 0.36, 0.002]), box(0.06, 0.12, 0.06, C.darkGrey, [0, 0.08, 0]), box(0.3, 0.03, 0.16, C.darkGrey, [0, 0.015, 0])),
  laptop: () => group(box(0.6, 0.03, 0.4, C.grey, [0, 0.015, 0]), box(0.6, 0.38, 0.02, C.darkGrey, [0, 0.2, -0.22], [-0.25, 0, 0]), box(0.54, 0.32, 0.025, C.sky, [0, 0.2, -0.215], [-0.25, 0, 0])),
  fridge: () =>
    group(
      box(0.46, 0.92, 0.42, C.white, [0, 0.46, 0]),
      box(0.47, 0.015, 0.43, C.grey, [0, 0.6, 0]),
      box(0.03, 0.18, 0.04, C.darkGrey, [0.18, 0.75, 0.22]),
      box(0.03, 0.22, 0.04, C.darkGrey, [0.18, 0.4, 0.22]),
    ),
  coffee: () =>
    group(cyl(0.24, 0.24, 0.03, C.white, [0, 0.015, 0], undefined, 14), cyl(0.15, 0.12, 0.22, C.white, [0, 0.14, 0], undefined, 12), cyl(0.14, 0.14, 0.01, C.darkBrown, [0, 0.245, 0], undefined, 12), ring(0.06, 0.02, C.white, [0.16, 0.15, 0])),
  tea: () => group(cyl(0.13, 0.11, 0.26, C.darkGreen, [0, 0.13, 0], undefined, 12), cyl(0.12, 0.12, 0.01, C.leaf, [0, 0.265, 0], undefined, 12)),
  juice: () => group(box(0.22, 0.34, 0.14, C.orange, [0, 0.17, 0]), box(0.16, 0.12, 0.145, C.yellow, [0, 0.18, 0]), cyl(0.012, 0.012, 0.16, C.white, [0.06, 0.4, 0], [0, 0, 0.3], 6)),
  book: () => group(box(0.36, 0.5, 0.1, C.red, [0, 0.25, 0]), box(0.34, 0.48, 0.105, C.cream, [0.015, 0.25, 0])),
  dictionary: () => group(box(0.38, 0.52, 0.2, C.blue, [0, 0.26, 0]), box(0.36, 0.5, 0.205, C.cream, [0.015, 0.26, 0]), box(0.385, 0.06, 0.205, C.yellow, [0, 0.4, 0])),
  magazine: () => group(box(0.38, 0.5, 0.03, C.purple, [0, 0.25, 0]), box(0.3, 0.08, 0.035, C.yellow, [0, 0.4, 0]), box(0.24, 0.18, 0.035, C.pink, [0, 0.18, 0])),
  notebook: () => group(box(0.36, 0.5, 0.04, C.green, [0, 0.25, 0]), box(0.2, 0.08, 0.045, C.white, [0, 0.36, 0])),
  dog: () => animal(C.tan, C.darkBrown, "dog"),
  cat: () => animal(C.grey, C.darkGrey, "cat"),
  fish: () => group(ball(0.22, C.blue, [0, 0.16, 0], [1.6, 0.7, 0.45]), cone(0.12, 0.18, C.sky, [-0.4, 0.16, 0], [0, 0, HALF_PI], 4), ball(0.025, C.black, [0.26, 0.2, 0.06], undefined, 6)),
  jacket: () => garment(C.brown, 0.7, [box(0.04, 0.7, 0.11, C.darkBrown, [0, 0.35, 0.01])]),
  sweater: () => garment(C.red, 0.55, [box(0.46, 0.06, 0.11, C.darkRed, [0, 0.03, 0.005]), box(0.16, 0.05, 0.11, C.darkRed, [0, 0.54, 0.005])]),
  suit: () => garment(C.navy, 0.7, [box(0.14, 0.22, 0.11, C.white, [0, 0.56, 0.01]), box(0.04, 0.2, 0.12, C.red, [0, 0.54, 0.015])]),
  shoes: () => {
    const shoe = (z: number): THREE.Group => group(box(0.42, 0.12, 0.14, C.darkBrown, [0, 0.06, z]), box(0.16, 0.12, 0.14, C.darkBrown, [-0.13, 0.17, z]), box(0.44, 0.03, 0.15, C.black, [0, 0.015, z]));
    return group(shoe(-0.1), shoe(0.1));
  },
  socks: () => {
    const sock = (x: number): THREE.Group => group(box(0.12, 0.4, 0.06, C.white, [x, 0.3, 0]), box(0.24, 0.12, 0.06, C.white, [x + 0.06, 0.06, 0]), box(0.125, 0.06, 0.065, C.blue, [x, 0.45, 0]));
    return group(sock(-0.12), sock(0.12));
  },
};

/** Mẫu 3D đã chuẩn hóa: cạnh lớn nhất = `size`, đáy ở y = 0, tâm ngang ở gốc. */
export function buildModel(model: ShopModel, size: number): THREE.Group {
  const inner = BUILDERS[model]();
  const bb = new THREE.Box3().setFromObject(inner);
  const dim = bb.getSize(new THREE.Vector3());
  const k = size / Math.max(dim.x, dim.y, dim.z, 1e-6);
  const center = bb.getCenter(new THREE.Vector3());
  inner.position.set(-center.x, -bb.min.y, -center.z);
  const outer = new THREE.Group();
  outer.add(inner);
  outer.scale.setScalar(k);
  return outer;
}
