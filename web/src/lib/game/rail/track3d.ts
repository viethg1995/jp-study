// Hình khối đường ray của cảnh 3D (plan/be-ghi-duong-ray Q4): dựng một lần, mọi đoạn đường dùng chung.
// Hệ tọa độ của một đoạn: gốc ở đầu đoạn, tàu chạy về -z; ghi ở z = -RUN, 3 nhánh tách ra tới z = -(RUN + FAN).
import * as THREE from "three";
import type { Branch } from "./session.ts";

/** Đoạn thẳng từ đầu đoạn tới ghi (m). */
export const RUN = 60;
/** Từ ghi tới hết phần tách nhánh = chỗ nối đoạn sau. */
export const FAN = 17;
/** Đường thẳng kéo dài sau nhánh khi chưa biết nhánh nào thông. */
export const EXT = 60;
/** Ụ chắn trên nhánh sai, tính từ ghi. */
export const BUFFER = 16.2;
export const GAUGE = 0.55;

/** Độ lệch ngang của nhánh tại quãng `s` sau ghi. */
export function offsetAt(branch: Branch, s: number, spread: number): number {
  const t = Math.min(1, Math.max(0, s / FAN));
  return (branch - 1) * spread * t * t * (3 - 2 * t);
}

type Line = (s: number) => { x: number; z: number };

/** Gom các tứ giác thành một geometry pháp tuyến phẳng. */
class Quads {
  private readonly v: number[] = [];
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void {
    for (const p of [a, b, c, a, c, d]) this.v.push(p.x, p.y, p.z);
  }
  /** Thanh tiết diện chữ nhật chạy theo đường (mặt trên + hai bên). */
  bar(line: Line, from: number, to: number, steps: number, off: number, half: number, y0: number, y1: number): void {
    const at = (s: number): { l: THREE.Vector3; r: THREE.Vector3 } => {
      const a = line(s - 0.01), b = line(s + 0.01), p = line(s);
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len; // sang phải hướng chạy
      const P = (o: number): THREE.Vector3 => new THREE.Vector3(p.x + nx * o, y1, p.z + nz * o);
      return { l: P(off - half), r: P(off + half) };
    };
    const low = (p: THREE.Vector3): THREE.Vector3 => new THREE.Vector3(p.x, y0, p.z);
    let a = at(from);
    for (let i = 1; i <= steps; i++) {
      const b = at(from + ((to - from) * i) / steps);
      this.quad(a.l, a.r, b.r, b.l);
      if (y1 > y0) {
        this.quad(a.r, low(a.r), low(b.r), b.r);
        this.quad(low(a.l), a.l, b.l, low(b.l));
      }
      a = b;
    }
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.v, 3));
    g.computeVertexNormals();
    return g;
  }
}

export interface TrackGeo {
  ballast: THREE.BufferGeometry;
  ties: THREE.BufferGeometry;
  rails: THREE.BufferGeometry;
}

function track(line: Line, from: number, to: number, curved: boolean): TrackGeo {
  const n = curved ? 24 : 1;
  const ballast = new Quads(), ties = new Quads(), rails = new Quads();
  ballast.bar(line, from, to, n, 0, 1.35, 0.03, 0.03);
  for (let s = from + 0.4; s < to; s += 0.95) {
    ties.bar(line, s - 0.16, s + 0.16, 1, 0, 0.95, 0.03, 0.12);
  }
  for (const o of [-GAUGE, GAUGE]) rails.bar(line, from, to, n, o, 0.06, 0.1, 0.26);
  return { ballast: ballast.build(), ties: ties.build(), rails: rails.build() };
}

export interface TrackSet {
  run: TrackGeo;
  ext: TrackGeo;
  fans: readonly TrackGeo[];
  /** Vệt sáng của nhánh đang chọn. */
  glows: readonly THREE.BufferGeometry[];
  dispose(): void;
}

export function buildTracks(spread: number): TrackSet {
  const straight: Line = (s) => ({ x: 0, z: -s });
  const fan = (b: Branch): Line => (s) => ({ x: offsetAt(b, s, spread), z: -s });
  const run = track(straight, 0, RUN, false);
  const ext = track(straight, 0, EXT, false);
  const all = ([0, 1, 2] as const).map(fan);
  const fans = all.map((l) => track(l, 0, FAN, true));
  const glows = all.map((l) => {
    const q = new Quads();
    q.bar(l, -5, FAN + 14, 40, 0, 0.36, 0.17, 0.17);
    return q.build();
  });
  return {
    run,
    ext,
    fans,
    glows,
    dispose() {
      for (const t of [run, ext, ...fans]) for (const g of [t.ballast, t.ties, t.rails]) g.dispose();
      for (const g of glows) g.dispose();
    },
  };
}
