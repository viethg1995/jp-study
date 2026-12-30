// Quiz "nghe phân biệt" (plan/trong-am Q5): hai từ cùng kana khác trọng âm (箸 / 橋) — nghe rồi chọn từ.
//   v-pair  audio <id>-p (từ + が với danh từ; thể từ điển với động từ) → từ + nghĩa; nhiễu: từ còn lại của nhóm
// Chỉ 9 nhóm nên nhúng thẳng vào trang /vocabulary/trong-am/, không chia file và không lọc theo bài.
import type { Dict } from "../../i18n/vi";
import { describePitch } from "../pitch";
import type { PitchPair } from "../schemas";
import type { QuizItem } from "./types";
import { finalizeDeck, type DeckIssue } from "./validate";

export const PAIR_KIND = "v-pair";

type Member = PitchPair["members"][number];

/** "箸 · Đũa" */
export const pairOption = (m: Pick<Member, "word" | "meaning_vi">): string => `${m.word} · ${m.meaning_vi}`;

/** `hrefOf`: thẻ từ trong trang bài (vocabHref). `hasAudio`: thiếu file của một từ thì bỏ cả nhóm (Web Speech không giữ được trọng âm). */
export function buildPairDeck(
  pairs: readonly PitchPair[],
  hrefOf: (vocabId: string) => string,
  hasAudio: (audioId: string) => boolean,
  text: Dict,
): { items: QuizItem[]; dropped: DeckIssue[] } {
  const items = pairs
    .filter((p) => p.members.every((m) => hasAudio(m.audio_id)))
    .flatMap((p) =>
      p.members.map((m): QuizItem => {
        const others = p.members.filter((x) => x !== m);
        const said = p.kana + (p.particle ?? "");
        return {
          id: `${PAIR_KIND}:${m.vocab_id}`,
          kind: PAIR_KIND,
          prompt: said,
          promptLang: "ja",
          hint: null,
          question: text.quiz.deck.ask.pair,
          answer: pairOption(m),
          accepted: others.filter((x) => x.accent === m.accent).map(pairOption),
          pool: others.filter((x) => x.accent !== m.accent).map(pairOption),
          explain: [m, ...others].map((x) => `${x.word}: ${describePitch(x.kana, x.accent, text.pitch)}`).join("\n"),
          href: hrefOf(m.vocab_id),
          tags: {},
          audio: { src: `audio/vocab/${m.audio_id}.mp3`, say: said },
        };
      }),
    );
  return finalizeDeck(items);
}
