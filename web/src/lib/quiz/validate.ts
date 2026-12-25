// Kiểm deck (plan/quiz/README.md, Kiến trúc: 5 quy tắc). Test của mọi deck gọi checkDeck; hàm sinh câu hỏi gọi finalizeDeck.
import { parseRuby } from "../ruby";
import { normalize } from "./core";
import type { QuizItem } from "./types";

export type DeckRule = "duplicate-id" | "answer-in-pool" | "pool-too-small" | "bad-ruby" | "leak" | "pin-not-in-pool";

export interface DeckIssue {
  id: string;
  rule: DeckRule;
  detail: string;
}

/** Số đáp án nhiễu tối thiểu để có 4 lựa chọn. */
export const MIN_POOL = 3;
/** Loại câu ít lựa chọn hơn: nhóm động từ I/II/III (Q6-3); trọng âm từ ngắn, cặp đồng âm (plan/trong-am Q5); が / を (plan/cap-tu Q5). */
export const MIN_POOL_BY_KIND: Readonly<Record<string, number>> = { "c-group": 2, "v-pitch": 1, "v-pair": 1, "v-trans": 1 };

// Toàn chuỗi phải là dãy token ruby hợp lệ — parseRuby bỏ qua ký tự lạ ({ lẻ, | ngoài ngoặc) nên không tự báo lỗi.
const RUBY_FULL = /^(?:\[\[|\]\]|\{[^{}|[\]]+\|[^{}|[\]]+\}|[^[\]{}|])*$/u;

/**
 * Chuỗi có dùng cú pháp ruby không ({…|…} hoặc [[…]]). Chuỗi thường (nghĩa tiếng Việt "hút [thuốc lá]")
 * hiển thị nguyên văn — parseRuby sẽ làm mất dấu [ ] lẻ nên không được đưa qua parser.
 */
export function isRuby(s: string): boolean {
  return s.includes("{") || s.includes("[[");
}

/** Chuỗi hợp lệ: chuỗi thường luôn hợp lệ; chuỗi ruby phải đúng cú pháp và [[ ]] đóng mở đúng cặp, không lồng. */
export function isValidRuby(s: string): boolean {
  if (!isRuby(s)) return !s.includes("}") && !s.includes("|");
  if (!RUBY_FULL.test(s)) return false;
  let open = false;
  for (const m of s.matchAll(/\[\[|\]\]/g)) {
    if ((m[0] === "[[") === open) return false;
    open = !open;
  }
  return !open;
}

/** Chữ hiển thị (bỏ furigana) và cách đọc (furigana thay cho chữ có ruby). */
export function rubyForms(s: string): { text: string; reading: string } {
  if (!isRuby(s)) return { text: s, reading: s };
  const segs = parseRuby(s);
  return { text: segs.map((x) => x.text).join(""), reading: segs.map((x) => x.reading ?? x.text).join("") };
}

/**
 * Quy tắc 5: đáp án (chữ hoặc cách đọc) xuất hiện trong chữ hoặc furigana của câu hỏi. Hàm sinh câu hỏi dùng để lọc trước.
 * Câu điền từ (`v-cloze`, bước 2.2 plan/quiz/q04b-cloze-inflected.md): chỉ xét **chữ hiển thị** — cách đọc trùng ở chữ
 * Hán khác không phải gợi ý (量 / 料理 りょうり, 医学 / 大学 だいがく, 西 / 沈みます にしず).
 * Chữ đáp án chỉ nằm **bên trong một từ ghép dài hơn** có furigana (本 / {日本語|にほんご}, 国 / {中国|ちゅうごく},
 * 山 / {富士山|ふじさん}) cũng không tính — user chọn giữ câu gốc để tăng độ khó (2026-11-17).
 */
export function leaks(it: Pick<QuizItem, "prompt" | "answer"> & { kind?: string }): boolean {
  if (it.kind === "v-trans") return false; // đáp án là が / を: trùng kana trong từ khác ({上|あ}がります) không phải gợi ý
  const p = rubyForms(it.prompt), a = rubyForms(it.answer);
  // Cặp từ (plan/cap-tu Q5): đề là một từ, chỉ tính khi trùng hẳn — 来ます nằm trong 行"きます", 彼 trong 彼女 không phải gợi ý
  if (it.kind === "v-anto" || it.kind === "v-mate") return normalize(p.text) === normalize(a.text);
  if (it.kind === "v-cloze") {
    const t = normalize(a.text);
    if (t.length === 0) return true;
    const segs = isRuby(it.prompt) ? parseRuby(it.prompt) : [{ text: it.prompt, reading: null }];
    const shown = segs
      .map((s) => {
        const x = normalize(s.text);
        return s.reading !== null && x !== t && x.includes(t) ? "\u0000" : x;
      })
      .join("");
    return shown.includes(t);
  }
  const hay = [normalize(p.text), normalize(p.reading)];
  const needles = [...new Set([normalize(a.text), normalize(a.reading)])].filter((n) => n.length > 0);
  return needles.some((n) => hay.some((h) => h.includes(n)));
}

export function checkDeck(items: readonly QuizItem[]): DeckIssue[] {
  const issues: DeckIssue[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    const add = (rule: DeckRule, detail: string): void => {
      issues.push({ id: it.id, rule, detail });
    };
    // 3. id duy nhất
    if (seen.has(it.id)) add("duplicate-id", it.id);
    seen.add(it.id);

    // 4. ruby parse trọn vẹn
    for (const s of [it.prompt, it.answer, ...it.accepted, ...it.pool]) {
      if (!isValidRuby(s)) add("bad-ruby", s);
    }

    // 1. đáp án đúng không lọt vào nhiễu (so sau chuẩn hóa + bỏ ruby, vì người học thấy chữ hiển thị)
    const shown = (s: string): string => normalize(rubyForms(s).text);
    const correct = new Set([it.answer, ...it.accepted].map(shown));
    for (const p of it.pool) if (correct.has(shown(p))) add("answer-in-pool", p);

    if (it.pin !== undefined && !it.pool.includes(it.pin)) add("pin-not-in-pool", it.pin);

    // 2. đủ nhiễu khác nhau, không trùng
    const distinct = new Set(it.pool.map(shown));
    if (distinct.size !== it.pool.length) add("pool-too-small", `pool có mục trùng: ${it.pool.join(", ")}`);
    else if (distinct.size < (MIN_POOL_BY_KIND[it.kind] ?? MIN_POOL)) add("pool-too-small", `chỉ ${distinct.size} đáp án nhiễu`);

    // 5. câu hỏi không lộ đáp án (cả chữ hiển thị lẫn furigana của prompt)
    if (leaks(it)) add("leak", `"${it.answer}" lộ trong "${it.prompt}"`);
  }
  return issues;
}

/**
 * Dùng ở cuối hàm sinh câu hỏi: câu thiếu nhiễu (chỉ vi phạm pool-too-small) bị bỏ và ghi lý do;
 * mọi lỗi khác là lỗi sinh dữ liệu → throw (như pipeline: sai thì fail, không lặng lẽ bỏ qua).
 */
export function finalizeDeck(items: readonly QuizItem[]): { items: QuizItem[]; dropped: DeckIssue[] } {
  const issues = checkDeck(items);
  const fatal = issues.filter((x) => x.rule !== "pool-too-small");
  if (fatal.length > 0) {
    const head = fatal.slice(0, 5).map((x) => `${x.id} [${x.rule}] ${x.detail}`).join("\n");
    throw new Error(`Deck lỗi ${fatal.length} mục:\n${head}`);
  }
  const drop = new Set(issues.map((x) => x.id));
  return { items: items.filter((x) => !drop.has(x.id)), dropped: issues };
}
