// Nguồn đề game Phi thuyền chữ — Từ vựng (plan/phi-thuyen-chu, tách ra ở plan/phi-thuyen-kanji Q1).
// Đề = deck quiz từ vựng (vocabulary/quiz/<cấp>-<doc|tu|nghe>-<bài đầu>.json); 3 cấp theo LEVEL_LESSONS của quiz.
import { LEVEL_LESSONS, VOCAB_LEVELS } from "../../../quiz/vocab.ts";
import type { ShipModeDef, ShipSourceData } from "../source.ts";

export const VOCAB_MODES: readonly ShipModeDef[] = [
  { id: "doc", label: "Đọc chữ", desc: "Thiên thạch mang chữ Hán — trả lời cách đọc", icon: "🈶", deck: "doc", kind: "v-read", typing: "kana" },
  { id: "nghia", label: "Nghĩa → từ", desc: "Thiên thạch mang nghĩa tiếng Việt — trả lời từ tiếng Nhật", icon: "💬", deck: "tu", kind: "v-word", typing: "kana" },
  { id: "nghe", label: "Nghe", desc: "Nghe từ — bắn thiên thạch mang nghĩa đúng", icon: "🎧", deck: "nghe", kind: "v-listen", typing: null, listen: true },
];

/** Số từ một màn (ít hơn nếu bài không đủ — bù từ bài trước tới VOCAB_MIN_WORDS). */
export const VOCAB_ROUND_WORDS = 20;
export const VOCAB_MIN_WORDS = 10;

export function vocabSource(audioIds: string[]): ShipSourceData {
  return {
    id: "vocab",
    modes: [...VOCAB_MODES],
    levels: VOCAB_LEVELS.map((id) => ({ id, label: LEVEL_LESSONS[id].label })),
    views: null,
    ranges: { "-": Object.fromEntries(VOCAB_LEVELS.map((id) => [id, { from: LEVEL_LESSONS[id].from, to: LEVEL_LESSONS[id].to }])) },
    chunkDir: "vocabulary/quiz",
    roundWords: VOCAB_ROUND_WORDS,
    minWords: VOCAB_MIN_WORDS,
    unit: "từ",
    quizPath: "vocabulary/quiz/",
    quizName: "quiz từ vựng",
    progressKey: "gameShip",
    audioIds,
  };
}
