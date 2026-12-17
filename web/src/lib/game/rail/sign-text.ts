// Chữ trên 3 biển (plan/be-ghi-duong-ray, Ràng buộc "Biển chữ ở 375px"): chỗ được ngắt dòng và cỡ chữ vừa biển.
// Hàm thuần — ước lượng theo em (kana / Hán = 1em, furigana = 0,5em mỗi chữ) nên kiểm được trên toàn bộ dữ liệu.
import { parseRuby } from "../../ruby.ts";

export const SIGN_MIN_PX = 12;
export const SIGN_MAX_LINES = 3;

export interface SignPiece {
  text: string;
  reading: string | null;
}
/** Được ngắt trước các đuôi này. */
const BREAK = /(じゃ|ありません|ません|でした)/;

/** Các mảnh không ngắt bên trong: mỗi cụm chữ Hán, phần kana tách trước じゃ / ありません / ません / でした. */
export function signPieces(ruby: string): SignPiece[] {
  return parseRuby(ruby).flatMap((s): SignPiece[] =>
    s.reading !== null ? [{ text: s.text, reading: s.reading }] : s.text.split(BREAK).filter(Boolean).map((text) => ({ text, reading: null })),
  );
}

const emOf = (p: SignPiece): number => Math.max([...p.text].length, p.reading ? [...p.reading].length * 0.5 : 0);

/** Số dòng khi mỗi dòng chứa `perLine` em; mảnh dài hơn một dòng thì bị ngắt giữa chừng. */
export function signLines(ruby: string, perLine: number): number {
  let lines = 1;
  let used = 0;
  for (const p of signPieces(ruby)) {
    const w = emOf(p);
    if (used + w <= perLine) used += w;
    else if (w <= perLine) {
      lines++;
      used = w;
    } else {
      if (used > 0) lines++;
      lines += Math.ceil(w / Math.floor(perLine)) - 1;
      used = w % Math.floor(perLine) || Math.floor(perLine);
    }
  }
  return lines;
}

/** Cỡ chữ lớn nhất (px) để không mảnh nào bị ngắt giữa chừng và không quá 2 dòng; không được thì nhỏ nhất có thể. */
export function signFontPx(ruby: string, width: number, maxPx: number): number {
  const longest = Math.max(...signPieces(ruby).map(emOf));
  for (let px = Math.floor(maxPx); px > SIGN_MIN_PX; px--) {
    if (longest * px <= width && signLines(ruby, width / px) <= 2) return px;
  }
  return SIGN_MIN_PX;
}
