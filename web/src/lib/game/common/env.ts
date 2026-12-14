// Môi trường game dùng chung (plan/phi-thuyen-chu Q1): phát hiện WebGL, giảm chuyển động, màn cảm ứng, DOM nhỏ.
// Không import three — gọi được trước khi tải cảnh 3D.
import { parseRuby } from "../../ruby.ts";

/** Trình duyệt có WebGL không (không tạo renderer three). */
export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

export const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Thiết bị chính là cảm ứng / màn hẹp (mặc định chọn đáp án thay vì gõ). */
export const touchFirst = (): boolean => matchMedia("(pointer: coarse)").matches || matchMedia("(max-width: 40rem)").matches;

export function el<T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T {
  const e = root.querySelector<T>(sel);
  if (!e) throw new Error(`game: thiếu phần tử ${sel}`);
  return e;
}

/** Ruby {漢字|かな} → <ruby> (an toàn: chỉ dùng textContent). */
export function rubyNodes(ruby: string): Node[] {
  return parseRuby(ruby).map((s) => {
    if (!s.reading) return document.createTextNode(s.text);
    const r = document.createElement("ruby");
    r.append(s.text);
    const rt = document.createElement("rt");
    rt.textContent = s.reading;
    r.append(rt);
    return r;
  });
}

/** Sao cuối màn (công thức chung hai game): thua 0; xong 1; đúng ≥ 80% 2; đúng hết + không lỗi phụ 3. */
export function starsOf(failed: boolean, correct: number, total: number, flawless: boolean): 0 | 1 | 2 | 3 {
  if (failed) return 0;
  if (total > 0 && correct === total && flawless) return 3;
  if (total > 0 && correct / total >= 0.8) return 2;
  return 1;
}
