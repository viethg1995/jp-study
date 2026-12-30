// Trọng âm (plan/trong-am Q3): hàm thuần — tách mora, cao / thấp, HTML hình trọng âm (dùng lúc build và ở quiz).
// Kiểu nhấn [n]: mora cuối còn cao giọng; 0 = không hạ giọng. Khớp split_moras ở pipeline transform/accent.py.

import { fill } from "../i18n/format";

/** Chữ mô tả theo ngôn ngữ (từ điển `pitch`): mẫu {tên}, truyền được sang trình duyệt. */
export interface PitchText {
  describe: string;
  flat: string;
  drop: string;
  also: string;
}

const SMALL = new Set("ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ");

/** きょう → ["きょ", "う"]; っ, ん, ー tính một mora. */
export function splitMoras(kana: string): string[] {
  const out: string[] = [];
  for (const c of kana) {
    if (SMALL.has(c) && out.length > 0) out[out.length - 1] += c;
    else out.push(c);
  }
  return out;
}

/** Mora thứ i (từ 0) cao giọng? i = số mora → trợ từ đi sau. */
export function isHigh(i: number, accent: number): boolean {
  if (accent === 0) return i > 0;
  if (accent === 1) return i === 0;
  return i > 0 && i < accent;
}

export type PitchType = "平板" | "頭高" | "中高" | "尾高";

export function pitchType(moras: number, accent: number): PitchType {
  if (accent === 0) return "平板";
  if (accent === 1) return "頭高";
  return accent === moras ? "尾高" : "中高";
}

/** Lời mô tả cho tooltip / trình đọc màn hình. */
export function describePitch(kana: string, accent: number, text: PitchText): string {
  const n = splitMoras(kana).length;
  const where = accent === 0 ? text.flat : fill(text.drop, { n: accent });
  return fill(text.describe, { n: accent, type: pitchType(n, accent), where });
}

/** Từ loại đọc kèm trợ từ が để phân biệt 平板 / 尾高. */
export const takesParticle = (posCode: string): boolean => ["N", "PN", "Pro"].includes(posCode);

const escape = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * HTML hình trọng âm. Số [n] và が mờ nằm ở ::after (data-*) → textContent chỉ là kana, tắt công tắc không xê dịch chữ.
 * `accents`: kiểu đầu vẽ đường, các kiểu còn lại chỉ ghi số. CSS: `.pitch` ở global.css.
 */
export function pitchHtml(kana: string, accents: readonly number[], ghost: boolean, text: PitchText): string {
  const main = accents[0] ?? 0;
  const moras = splitMoras(kana);
  const body = moras
    .map((m, i) => {
      const cls = ["pm", isHigh(i, main) ? "hi" : "", main > 0 && i === main - 1 ? "drop" : ""].filter(Boolean).join(" ");
      return `<span class="${cls}">${escape(m)}</span>`;
    })
    .join("");
  const tail = ghost ? `<span class="pg${isHigh(moras.length, main) ? " hi" : ""}" data-g="が"></span>` : "";
  const nums = accents.map((a) => `[${a}]`).join("");
  return `<span class="pitch" lang="ja" title="${escape(accents.map((a) => describePitch(kana, a, text)).join(text.also))}">${body}${tail}<span class="pn" data-n="${nums}"></span></span>`;
}

// ---------------------------------------------------------------- lựa chọn quiz v-pitch

const OPTION = /^([ぁ-ゖァ-ヺー]+)(（が）)? \[(\d+)\]$/u;

/** Chữ của một lựa chọn: "はな（が） [2]" — runner vẽ thành hình bằng optionHtml. */
export const pitchOption = (kana: string, accent: number, ghost: boolean): string => `${kana}${ghost ? "（が）" : ""} [${accent}]`;

/** HTML của lựa chọn trọng âm; không phải dạng này → null (hiện chữ thường). */
export function optionHtml(s: string, text: PitchText): string | null {
  const m = OPTION.exec(s);
  return m ? pitchHtml(m[1]!, [Number(m[3])], Boolean(m[2]), text) : null;
}

// ---------------------------------------------------------------- tiêu đề thẻ từ

export interface HeadPart {
  text: string;
  accents: number[] | null;
}

/**
 * Kana của thẻ → các đoạn, đoạn khớp pitch.items mang trọng âm: "この～" → [この][～], "おっと/しゅじん" → [おっと][/][しゅじん].
 * Kana trong data có khoảng trắng (もう すこし) không chứa nguyên văn item → hiện theo item.
 */
export function headParts(kana: string, items: readonly { kana: string; accents: number[] }[]): HeadPart[] {
  const out: HeadPart[] = [];
  let rest = kana;
  for (const it of items) {
    const at = rest.indexOf(it.kana);
    if (at < 0) return items.length === 1 ? [{ text: it.kana, accents: it.accents }] : [{ text: kana, accents: null }];
    if (at > 0) out.push({ text: rest.slice(0, at), accents: null });
    out.push({ text: it.kana, accents: it.accents });
    rest = rest.slice(at + it.kana.length);
  }
  if (rest) out.push({ text: rest, accents: null });
  return out;
}
