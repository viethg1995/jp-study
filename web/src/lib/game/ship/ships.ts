// Mẫu phi thuyền (user 2026-12-15): 4 tàu chỉ khác hình thức — hình dáng, màu, lửa động cơ, tia laser; luật chơi như
// nhau. Tàu mới mở khóa theo tổng sao của game đang chơi. File này không import three: dùng cho Canvas 2D (render2d.ts),
// ảnh xem trước ở màn thiết lập và cảnh 3D (scene3d.ts đọc màu + vị trí động cơ / nòng súng).
// Màu ở đây là màu vật thể trong cảnh (canvas / WebGL), không phải màu giao diện (giao diện dùng token --color-space-*).

export type ShipModelId = "tien-phong" | "chim-ung" | "tuan-duong" | "tinh-van";
export type ShipShape = "classic" | "delta" | "twin" | "ring";

export interface ShipPalette {
  hull: string;
  hullShade: string;
  wing: string;
  wingEdge: string;
  cockpit: [string, string, string];
  flame: [string, string, string];
  laser: string;
  smoke: string;
}

export interface ShipModel {
  id: ShipModelId;
  label: string;
  desc: string;
  /** Tổng sao cần để mở (0 = có sẵn). */
  stars: number;
  shape: ShipShape;
  palette: ShipPalette;
  /** Vị trí ngang các động cơ (đơn vị = cỡ tàu s, 0 = giữa). */
  engines: number[];
  /** Vị trí ngang các nòng súng (Tuần dương bắn 2 tia). */
  guns: number[];
}

export const SHIP_MODELS: readonly ShipModel[] = [
  {
    id: "tien-phong",
    label: "Tiên phong",
    desc: "Tàu thăm dò cân bằng, cánh xanh",
    stars: 0,
    shape: "classic",
    palette: {
      hull: "#e9eef8",
      hullShade: "#9aa6c4",
      wing: "#3f7cff",
      wingEdge: "#a9c6ff",
      cockpit: ["#d8fbff", "#39c6ff", "#0b3c7a"],
      flame: ["#fff7d6", "#ffc24b", "rgba(255,110,40,0)"],
      laser: "#5fe3ff",
      smoke: "rgba(255,190,120,0.55)",
    },
    engines: [-0.28, 0.28],
    guns: [0],
  },
  {
    id: "chim-ung",
    label: "Chim ưng",
    desc: "Cánh tam giác nhọn, một động cơ lớn",
    stars: 10,
    shape: "delta",
    palette: {
      hull: "#fff1e0",
      hullShade: "#c7895a",
      wing: "#ff7a2f",
      wingEdge: "#ffd0a8",
      cockpit: ["#fffbe0", "#ffb020", "#7a3a00"],
      flame: ["#ffffff", "#ff9d3d", "rgba(255,60,20,0)"],
      laser: "#ffb547",
      smoke: "rgba(255,170,90,0.55)",
    },
    engines: [0],
    guns: [0],
  },
  {
    id: "tuan-duong",
    label: "Tuần dương",
    desc: "Thân đôi bọc giáp, bắn 2 tia",
    stars: 30,
    shape: "twin",
    palette: {
      hull: "#e6f5ea",
      hullShade: "#7fa58c",
      wing: "#2fbf71",
      wingEdge: "#a8f0c6",
      cockpit: ["#eafff4", "#3ddc97", "#0b5a35"],
      flame: ["#f4fff0", "#8dff8a", "rgba(40,200,120,0)"],
      laser: "#7dff9c",
      smoke: "rgba(150,240,170,0.5)",
    },
    engines: [-0.42, 0.42],
    guns: [-0.42, 0.42],
  },
  {
    id: "tinh-van",
    label: "Tinh vân",
    desc: "Vòng nhẫn năng lượng quanh buồng lái",
    stars: 60,
    shape: "ring",
    palette: {
      hull: "#f1e9ff",
      hullShade: "#9c86c9",
      wing: "#9b5cff",
      wingEdge: "#e0c8ff",
      cockpit: ["#fbe9ff", "#ff6bd5", "#4a0b6e"],
      flame: ["#ffffff", "#d18bff", "rgba(150,60,255,0)"],
      laser: "#ff7ae0",
      smoke: "rgba(210,150,255,0.5)",
    },
    engines: [-0.2, 0.2],
    guns: [0],
  },
];

export const DEFAULT_SHIP: ShipModelId = "tien-phong";
export const isShipModel = (x: unknown): x is ShipModelId => SHIP_MODELS.some((m) => m.id === x);
export const shipModel = (id: ShipModelId | string | null | undefined): ShipModel => SHIP_MODELS.find((m) => m.id === id) ?? SHIP_MODELS[0]!;
export const shipUnlocked = (m: ShipModel, totalStars: number): boolean => totalStars >= m.stars;

/**
 * Vẽ phi thuyền ở gốc tọa độ, mũi hướng lên, cỡ `s` px (thân dài ~2s). `t` (giây) cho lửa nhấp nháy;
 * `calm` (giảm chuyển động / ảnh xem trước) → lửa đứng yên.
 */
export function drawShip2D(ctx: CanvasRenderingContext2D, m: ShipModel, s: number, t: number, calm: boolean): void {
  const P = m.palette;
  // lửa động cơ (cộng sáng)
  ctx.globalCompositeOperation = "lighter";
  const big = m.engines.length === 1;
  for (const ex of m.engines) {
    const w = s * (big ? 0.2 : 0.12);
    const len = s * (big ? 1.05 : 0.75) * (1 + (calm ? 0 : 0.35 * Math.sin(t * 40 + ex * 9) + 0.2 * Math.random()));
    const y0 = m.shape === "ring" ? s * 0.5 : s * 0.55;
    const fl = ctx.createLinearGradient(0, y0, 0, y0 + len);
    fl.addColorStop(0, P.flame[0]);
    fl.addColorStop(0.35, P.flame[1]);
    fl.addColorStop(1, P.flame[2]);
    ctx.fillStyle = fl;
    ctx.beginPath();
    ctx.moveTo(ex * s - w, y0);
    ctx.quadraticCurveTo(ex * s, y0 + len * 1.15, ex * s + w, y0);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.lineWidth = Math.max(1, s * 0.04);
  ctx.strokeStyle = P.wingEdge;
  ctx.fillStyle = P.wing;

  const poly = (pts: [number, number][]): void => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  const hullGrad = (w: number, cx = 0): CanvasGradient => {
    const g = ctx.createLinearGradient((cx - w) * s, 0, (cx + w) * s, 0);
    g.addColorStop(0, P.hullShade);
    g.addColorStop(0.45, P.hull);
    g.addColorStop(1, P.hullShade);
    return g;
  };
  /** Thân thon: mũi ở `top`, đuôi rộng `w` ở `bottom`. */
  const body = (cx: number, top: number, bottom: number, w: number): void => {
    ctx.fillStyle = hullGrad(w, cx);
    ctx.beginPath();
    ctx.moveTo(cx * s, top * s);
    ctx.bezierCurveTo((cx + w * 1.15) * s, (top + 0.45) * s, (cx + w * 1.1) * s, (bottom - 0.3) * s, (cx + w * 0.65) * s, bottom * s);
    ctx.lineTo((cx - w * 0.65) * s, bottom * s);
    ctx.bezierCurveTo((cx - w * 1.1) * s, (bottom - 0.3) * s, (cx - w * 1.15) * s, (top + 0.45) * s, cx * s, top * s);
    ctx.fill();
  };
  const pods = (w: number, top: number, h: number): void => {
    ctx.fillStyle = P.hullShade;
    for (const ex of m.engines) {
      ctx.beginPath();
      ctx.roundRect((ex - w / 2) * s, top * s, w * s, h * s, s * 0.08);
      ctx.fill();
    }
  };
  const cockpit = (cy: number, rx: number, ry: number): void => {
    const g = ctx.createRadialGradient(-s * 0.05, (cy - ry * 0.5) * s, s * 0.02, 0, cy * s, ry * s);
    g.addColorStop(0, P.cockpit[0]);
    g.addColorStop(0.5, P.cockpit[1]);
    g.addColorStop(1, P.cockpit[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, cy * s, rx * s, ry * s, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  switch (m.shape) {
    case "classic":
      poly([[0, -0.2], [0.95, 0.45], [0.85, 0.62], [0, 0.4], [-0.85, 0.62], [-0.95, 0.45]]);
      pods(0.26, 0.15, 0.45);
      body(0, -1.05, 0.6, 0.28);
      cockpit(-0.35, 0.13, 0.28);
      break;
    case "delta":
      // cánh tam giác vuốt từ mũi ra sau, đuôi lõm
      poly([[0, -0.85], [1.0, 0.6], [0.55, 0.48], [0, 0.62], [-0.55, 0.48], [-1.0, 0.6]]);
      ctx.fillStyle = P.wingEdge;
      poly([[0, -0.2], [0.12, 0.5], [0, 0.42], [-0.12, 0.5]]);
      pods(0.36, 0.2, 0.38);
      body(0, -1.15, 0.58, 0.2);
      cockpit(-0.45, 0.1, 0.26);
      break;
    case "twin": {
      // hai thân song song nối bằng cánh ngang + cầu chỉ huy ở giữa
      poly([[-0.62, 0.05], [0.62, 0.05], [0.7, 0.35], [-0.7, 0.35]]);
      for (const cx of m.guns) body(cx, -0.95, 0.6, 0.2);
      pods(0.24, 0.3, 0.32);
      ctx.fillStyle = hullGrad(0.24);
      ctx.beginPath();
      ctx.roundRect(-0.22 * s, -0.45 * s, 0.44 * s, 0.75 * s, s * 0.14);
      ctx.fill();
      cockpit(-0.12, 0.13, 0.22);
      // nòng súng
      ctx.fillStyle = P.wingEdge;
      for (const cx of m.guns) ctx.fillRect((cx - 0.03) * s, -1.12 * s, 0.06 * s, 0.25 * s);
      break;
    }
    case "ring": {
      // vây nhỏ + thân tròn + vòng nhẫn năng lượng
      poly([[0, 0.05], [0.55, 0.55], [0.35, 0.62], [0, 0.42], [-0.35, 0.62], [-0.55, 0.55]]);
      pods(0.2, 0.2, 0.36);
      body(0, -0.9, 0.5, 0.32);
      cockpit(-0.2, 0.16, 0.24);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = P.laser;
      ctx.shadowColor = P.laser;
      ctx.shadowBlur = calm ? 6 : 10 + 4 * Math.sin(t * 6);
      ctx.lineWidth = Math.max(1.5, s * 0.07);
      ctx.beginPath();
      ctx.ellipse(0, -0.2 * s, 0.62 * s, 0.2 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }
  }
}
