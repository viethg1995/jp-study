// Audio từ vựng (plan/audio-tu-vung Q3): hàm thuần — đường dẫn file, văn bản đọc dự phòng, chọn giọng.
// File mp3 sinh trong pipeline (data/audio/vocab/<id>.mp3), copy sang dist/audio/vocab/ lúc build (astro.config.mjs).
// Không có file / lỗi tải → Web Speech API (giọng ja của máy); máy không có giọng ja → ẩn nút.
import { parseRuby } from "./ruby.ts";

/** URL file mp3 theo id (id từ vựng hoặc id câu ví dụ), ghép BASE_URL của site. */
export function audioUrl(base: string, id: string): string {
  return `${base.replace(/\/?$/, "/")}audio/vocab/${id}.mp3`;
}

/** Kana của từ → văn bản cho Web Speech: bỏ ～, '/' → '、' (giống pipeline transform/audio_text.clean). */
export function speechFromKana(kana: string): string {
  return kana
    .replace(/[～〜~]/g, "")
    .replace(/\s*[/／]\s*/g, "、")
    .replace(/[\s　]+/g, " ")
    .trim()
    .replace(/^[、，,\s]+|[、，,\s]+$/g, "");
}

/** Câu ví dụ ruby → cách đọc toàn kana (phần có furigana lấy furigana) — Web Speech không đọc nhầm chữ Hán. */
export function speechFromRuby(ruby: string): string {
  return parseRuby(ruby)
    .map((s) => s.reading ?? s.text)
    .join("");
}

export interface VoiceLike {
  lang: string;
  name: string;
  localService: boolean;
}

/** Giọng tiếng Nhật tốt nhất: ja-JP trước ja khác, giọng cài trên máy (không cần mạng) trước. Không có → null. */
export function pickJaVoice<V extends VoiceLike>(voices: readonly V[]): V | null {
  const ja = voices.filter((v) => /^ja\b/i.test(v.lang.replace("_", "-")));
  if (ja.length === 0) return null;
  const score = (v: V): number => (/^ja-JP$/i.test(v.lang.replace("_", "-")) ? 2 : 0) + (v.localService ? 1 : 0);
  return [...ja].sort((a, b) => score(b) - score(a))[0] ?? null;
}
