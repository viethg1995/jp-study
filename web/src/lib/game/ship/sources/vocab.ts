// Nguồn đề game Phi thuyền chữ — Từ vựng (plan/phi-thuyen-chu, tách ra ở plan/phi-thuyen-kanji Q1).
// Đề = deck quiz từ vựng (vocabulary/quiz/<cấp>-<doc|tu|nghe>-<bài đầu>.json); 3 cấp theo LEVEL_LESSONS của quiz.
import { LEVEL_LESSONS, VOCAB_LEVELS } from "../../../quiz/vocab.ts";
import type { Dict } from "../../../../i18n/vi.ts";
import { type ShipModeRule, type ShipSourceData, withText } from "../source.ts";

export const VOCAB_MODES: readonly ShipModeRule[] = [
  { id: "doc", icon: "🈶", deck: "doc", kind: "v-read", typing: "kana" },
  { id: "nghia", icon: "💬", deck: "tu", kind: "v-word", typing: "kana" },
  { id: "nghe", icon: "🎧", deck: "nghe", kind: "v-listen", typing: null, listen: true },
];

/** Số từ một màn (ít hơn nếu bài không đủ — bù từ bài trước tới VOCAB_MIN_WORDS). */
export const VOCAB_ROUND_WORDS = 20;
export const VOCAB_MIN_WORDS = 10;

export function vocabSource(audioIds: string[], text: Dict["game"]["ship"]["vocab"]): ShipSourceData {
  return {
    id: "vocab",
    modes: withText(VOCAB_MODES, text.modes),
    levels: VOCAB_LEVELS.map((id) => ({ id, label: LEVEL_LESSONS[id].label })),
    views: null,
    ranges: { "-": Object.fromEntries(VOCAB_LEVELS.map((id) => [id, { from: LEVEL_LESSONS[id].from, to: LEVEL_LESSONS[id].to }])) },
    chunkDir: "vocabulary/quiz",
    roundWords: VOCAB_ROUND_WORDS,
    minWords: VOCAB_MIN_WORDS,
    text: text.source,
    quizPath: "vocabulary/quiz/",
    progressKey: "gameShip",
    audioIds,
  };
}
