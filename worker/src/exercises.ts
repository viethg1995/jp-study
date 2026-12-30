// Đề dịch lấy từ data/translation.json (output pipeline), đóng gói vào worker lúc deploy.
// Sửa/thêm đề → chạy pipeline build-translation → deploy lại worker (và web).
import data from "../../data/translation.json";
import en from "../../data/i18n/en/translation.json";

/** Ngôn ngữ của người học. Trường *_vi giữ tên cũ, nội dung theo ngôn ngữ (như web/src/i18n/content.ts). */
export type Lang = "vi" | "en";
export const LANGS: readonly Lang[] = ["vi", "en"];

/** Câu đơn t-LL-NN: đề Việt/Anh → học viên dịch sang tiếng Nhật. */
export interface Exercise {
  id: string;
  lesson: number;
  title_vi: string;
  prompt_lang: "vi" | "en";
  focus_vi: string[];
  sentences: { prompt: string; references: string[]; note_vi: string | null }[];
}

/** Đoạn văn p-nX-NNN: song ngữ theo câu, dùng cho 2 chiều. */
export interface Passage {
  id: string;
  level: "n5" | "n4" | "n3";
  title_vi: string;
  focus_vi: string[];
  sentences: { ja_text: string; ja_alt: string[]; vi: string; vi_alt: string[]; note_vi: string | null; para: number }[];
}

export type Direction = "ja-vi" | "vi-ja";
export const DIRECTIONS: readonly Direction[] = ["ja-vi", "vi-ja"];

const SCHEMA_VERSION = 2;
if (data.schema_version !== SCHEMA_VERSION) {
  throw new Error(`translation.json schema_version ${data.schema_version} ≠ ${SCHEMA_VERSION}`);
}
const byId = new Map<string, Exercise>((data.exercises as Exercise[]).map((e) => [e.id, e]));
const passageById = new Map<string, Passage>((data.passages as unknown as Passage[]).map((p) => [p.id, p]));

const tr = new Map<string, string>(en.items.map((x) => [x.key, x.text]));
/** Bản dịch của một ghi chú; thiếu → bỏ ghi chú (không đưa tiếng Việt vào prompt tiếng Anh). */
const noteEn = (id: string, i: number, note: string | null): string | null => (note === null ? null : (tr.get(`${id}/note/${i}`) ?? null));
const focusEn = (id: string, focus: string[]): string[] => focus.flatMap((_, i) => tr.get(`${id}/focus/${i}`) ?? []);

/** Đề tiếng Anh; thiếu tiêu đề hoặc một câu chưa dịch → undefined (web cũng không mở trang đó). */
function exerciseEn(x: Exercise): Exercise | undefined {
  const title = tr.get(`${x.id}/title`);
  const prompts = x.sentences.map((s, i) => (x.prompt_lang === "en" ? s.prompt : tr.get(`${x.id}/prompt/${i}`)));
  if (title === undefined || prompts.includes(undefined)) return undefined;
  return {
    ...x,
    title_vi: title,
    prompt_lang: "en",
    focus_vi: focusEn(x.id, x.focus_vi),
    sentences: x.sentences.map((s, i) => ({ ...s, prompt: prompts[i]!, note_vi: noteEn(x.id, i, s.note_vi) })),
  };
}

function passageEn(p: Passage): Passage | undefined {
  const title = tr.get(`${p.id}/title`);
  const texts = p.sentences.map((_, i) => tr.get(`${p.id}/s/${i}`));
  if (title === undefined || texts.includes(undefined)) return undefined;
  return {
    ...p,
    title_vi: title,
    focus_vi: focusEn(p.id, p.focus_vi),
    sentences: p.sentences.map((s, i) => ({ ...s, vi: texts[i]!, vi_alt: [], note_vi: noteEn(p.id, i, s.note_vi) })),
  };
}

export function getExercise(id: string, lang: Lang): Exercise | undefined {
  const x = byId.get(id);
  return x && lang === "en" ? exerciseEn(x) : x;
}

export function getPassage(id: string, lang: Lang): Passage | undefined {
  const p = passageById.get(id);
  return p && lang === "en" ? passageEn(p) : p;
}
