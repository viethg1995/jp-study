// Luyện viết Kanji (plan/luyen-viet Q1): chấm từng nét người học vẽ so với nét KanjiVG (viewBox 0 0 109 109).
// Hàm thuần, không đụng DOM — chạy được dưới `node --test` trên toàn bộ data/kanji/strokes.json.
//
// Cách chấm: KanjiVG lưu đường giữa (centerline) của mỗi nét → lấy mẫu lại cả nét chuẩn lẫn nét vẽ thành
// RESAMPLE điểm cách đều theo độ dài, rồi so khoảng cách trung bình, điểm đầu / cuối và hướng đặt bút → nhấc bút.

export type Point = readonly [number, number];

/** Kết quả chấm một nét: đúng · quá ngắn (chạm) · viết ngược chiều · đúng hình nhưng là nét sau (sai thứ tự) · sai. */
export type StrokeVerdict = "ok" | "short" | "reversed" | "order" | "wrong";

export const RESAMPLE = 24;
/** Ngưỡng (đơn vị viewBox 109): khoảng cách trung bình giữa 2 nét đã lấy mẫu. */
export const TOL_MEAN = 15;
/** Ngưỡng điểm đặt bút / nhấc bút. */
export const TOL_END = 22;
/** Nét vẽ ngắn hơn mức này coi là chạm, không phải nét. */
export const MIN_LENGTH = 3;
/** Chỉ xét hướng khi dây cung nét chuẩn (đầu → cuối) đủ dài; nét gần khép kín không có hướng rõ. */
export const DIRECTION_CHORD = 10;

const SEGMENTS_PER_CURVE = 12;

/** Đổi path `d` của KanjiVG (lệnh M m C c S s L l) thành đường gấp khúc. */
export function pathToPolyline(d: string): Point[] {
  const tokens = d.match(/[MmCcSsLl]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const out: Point[] = [];
  let i = 0;
  let cmd = "";
  let x = 0;
  let y = 0;
  let prevCtrl: Point | null = null; // điểm điều khiển thứ 2 của lệnh C/S trước (cho S)
  const num = (): number => Number(tokens[i++]);
  const cubic = (p1: Point, p2: Point, p3: Point): void => {
    const p0: Point = [x, y];
    for (let k = 1; k <= SEGMENTS_PER_CURVE; k++) {
      const t = k / SEGMENTS_PER_CURVE;
      const u = 1 - t;
      out.push([
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      ]);
    }
    prevCtrl = p2;
    [x, y] = p3;
  };
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    switch (cmd.toLowerCase()) {
      case "m": {
        x = ox + num();
        y = oy + num();
        out.push([x, y]);
        prevCtrl = null;
        cmd = rel ? "l" : "L"; // cặp số tiếp sau M là L
        break;
      }
      case "l": {
        x = ox + num();
        y = oy + num();
        out.push([x, y]);
        prevCtrl = null;
        break;
      }
      case "c": {
        const p1: Point = [ox + num(), oy + num()];
        const p2: Point = [ox + num(), oy + num()];
        const p3: Point = [ox + num(), oy + num()];
        cubic(p1, p2, p3);
        break;
      }
      case "s": {
        const pc: Point | null = prevCtrl;
        const p1: Point = pc ? [2 * x - pc[0], 2 * y - pc[1]] : [x, y];
        const p2: Point = [ox + num(), oy + num()];
        const p3: Point = [ox + num(), oy + num()];
        cubic(p1, p2, p3);
        break;
      }
      default:
        throw new Error(`pathToPolyline: lệnh không hỗ trợ "${cmd}" trong "${d}"`);
    }
  }
  return out;
}

const dist = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function polylineLength(pts: readonly Point[]): number {
  let s = 0;
  for (let k = 1; k < pts.length; k++) s += dist(pts[k - 1]!, pts[k]!);
  return s;
}

/** Lấy mẫu lại thành `n` điểm cách đều theo độ dài (điểm đầu, cuối giữ nguyên). */
export function resample(pts: readonly Point[], n = RESAMPLE): Point[] {
  if (pts.length === 0) return [];
  const total = polylineLength(pts);
  if (total === 0) return Array.from({ length: n }, () => pts[0]!);
  const step = total / (n - 1);
  const out: Point[] = [pts[0]!];
  let k = 1;
  let acc = 0; // độ dài đã đi tới pts[k-1]
  for (let j = 1; j < n - 1; j++) {
    const target = j * step;
    while (k < pts.length - 1 && acc + dist(pts[k - 1]!, pts[k]!) < target) {
      acc += dist(pts[k - 1]!, pts[k]!);
      k++;
    }
    const a = pts[k - 1]!;
    const b = pts[k]!;
    const seg = dist(a, b);
    const t = seg === 0 ? 0 : Math.min(1, (target - acc) / seg);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

/** Nét chuẩn đã chuẩn bị sẵn để chấm (tính một lần mỗi chữ). */
export interface RefStroke {
  pts: Point[]; // đã lấy mẫu lại
  length: number;
}

export function refStrokes(ds: readonly string[]): RefStroke[] {
  return ds.map((d) => {
    const poly = pathToPolyline(d);
    return { pts: resample(poly), length: polylineLength(poly) };
  });
}

function meanDist(a: readonly Point[], b: readonly Point[]): number {
  let s = 0;
  for (let k = 0; k < a.length; k++) s += dist(a[k]!, b[k]!);
  return s / a.length;
}

/** Nét vẽ (đã lấy mẫu lại) có khớp nét chuẩn không: hình, điểm đầu / cuối, hướng. */
function matches(user: readonly Point[], ref: RefStroke): boolean {
  const r = ref.pts;
  const first = r[0]!;
  const last = r[r.length - 1]!;
  const uFirst = user[0]!;
  const uLast = user[user.length - 1]!;
  if (dist(uFirst, first) > TOL_END || dist(uLast, last) > TOL_END) return false;
  if (meanDist(user, r) > TOL_MEAN) return false;
  const chord = dist(first, last);
  if (chord >= DIRECTION_CHORD) {
    const ux = uLast[0] - uFirst[0];
    const uy = uLast[1] - uFirst[1];
    const rx = last[0] - first[0];
    const ry = last[1] - first[1];
    const un = Math.hypot(ux, uy);
    if (un === 0 || (ux * rx + uy * ry) / (un * chord) < 0.5) return false;
  }
  return true;
}

/**
 * Chấm nét người học vẽ (`drawn`, toạ độ viewBox) khi đang chờ nét thứ `index` (0-based) của chữ.
 * - "ok": khớp nét `index`;
 * - "reversed": khớp nét `index` nếu vẽ theo chiều ngược lại;
 * - "order": không khớp nét `index` nhưng khớp một nét sau (viết sai thứ tự);
 * - "short": chỉ chạm / quá ngắn;
 * - "wrong": còn lại.
 */
export function checkStroke(drawn: readonly Point[], refs: readonly RefStroke[], index: number): StrokeVerdict {
  const ref = refs[index];
  if (!ref) throw new Error(`checkStroke: không có nét ${index}`);
  if (drawn.length < 2 || polylineLength(drawn) < MIN_LENGTH) return "short";
  const user = resample(drawn);
  if (matches(user, ref)) return "ok";
  if (matches([...user].reverse(), ref)) return "reversed";
  for (let j = index + 1; j < refs.length; j++) if (matches(user, refs[j]!)) return "order";
  return "wrong";
}

/** Câu đề trên mặt viết: "NHẬT · ngày, mặt trời · 4 nét". `hanViet` null = ngôn ngữ không có âm này. `strokes`: số nét đã kèm chữ theo ngôn ngữ của trang. */
export function writingPrompt(hanViet: readonly string[] | null, meaning: string | null, strokes: string): string {
  return [hanViet && (hanViet.join(" / ") || "—"), meaning, strokes].filter(Boolean).join(" · ");
}

/** Sai liên tiếp ở một nét bao nhiêu lần thì tự hiện gợi ý nét đó. */
export const HINT_AFTER = 3;

/** Bấm "Gợi ý nét" từ lần thứ bao nhiêu (mỗi chữ, tính lại khi Viết lại / đổi chữ) thì hiện ảnh nhắc (Q6, Q8: 3 → 4). */
export const NAG_AFTER = 4;

/** Tổng số lần viết sai trong cả chữ từ lần thứ bao nhiêu thì hiện ảnh nhắc (mỗi lần sai sau đó cũng hiện) (Q8). */
export const NAG_MISTAKES = 3;

/** Bấm "⇄ Xem cách viết" khi chưa viết xong chữ: từ lần thứ bao nhiêu thì không lật thẻ nữa mà hiện ảnh nhắc (Q9). */
export const PEEK_NAG_AFTER = 4;

/** Luyện viết theo bài (Q4): chữ chưa viết xong kế tiếp sau vị trí `from` (quay vòng), -1 nếu đã viết hết. */
export function nextPending(done: readonly boolean[], from: number): number {
  const n = done.length;
  for (let k = 1; k <= n; k++) {
    const i = (((from + k) % n) + n) % n;
    if (!done[i]) return i;
  }
  return -1;
}
