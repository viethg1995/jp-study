// Nguồn đề Kanji của game phi thuyền (plan/phi-thuyen-kanji Q2) — chạy trên deck quiz Kanji thật (data/kanji).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { loadKanjiSource } from "../../../test/data.ts";
import { vi } from "../../../i18n/vi.ts";
import { KANJI_LEVELS, KANJI_VIEWS, type KanjiKindSlug, type KanjiLevel, type KanjiView, buildKanjiDeck, kanjiLessonRanges } from "../../quiz/kanji.ts";
import { mulberry32 } from "../../quiz/random.ts";
import { typedKey } from "../../quiz/typing.ts";
import type { QuizItem } from "../../quiz/types.ts";
import { hvKey, hvKeys, inputKey, pickRound, toQuestion } from "./deck.ts";
import { START_LIVES } from "./levels.ts";
import { ShipSession } from "./session.ts";
import { lessonsIn, rangeOf, roundConfig } from "./source.ts";
import { KANJI_MIN_WORDS, KANJI_MODES, KANJI_READ_PER_CHAR, KANJI_ROUND_WORDS, SHIP_KANJI_LEVELS, kanjiSay, kanjiShipSource } from "./sources/kanji.ts";

const src = loadKanjiSource();
const ranges = kanjiLessonRanges(src);
const source = kanjiShipSource(ranges, vi.game.ship.kanji, "vi");
const decks = new Map<string, QuizItem[]>();
const deck = (view: KanjiView, level: KanjiLevel, slug: string): QuizItem[] => {
  const k = `${view}-${level}-${slug}`;
  if (!decks.has(k)) decks.set(k, buildKanjiDeck(src, view, level, slug as KanjiKindSlug, vi).items);
  return decks.get(k)!;
};
const lessonsOfItem = (it: QuizItem): number[] => [it.tags.lesson].flat().filter((x): x is number => typeof x === "number");

describe("nguồn đề Kanji", () => {
  test("cấp / cách xếp chép khớp lib/quiz/kanji.ts", () => {
    assert.deepEqual([...SHIP_KANJI_LEVELS], [...KANJI_LEVELS]);
    assert.deepEqual(
      source.views!.map((v) => [v.id, v.label]),
      KANJI_VIEWS.map((v) => [v, vi.kanji.views[v]]),
    );
    for (const m of KANJI_MODES) assert.ok(["hv", "doc", "nghia", "chu"].includes(m.deck), m.deck);
  });

  for (const view of KANJI_VIEWS) {
    for (const level of KANJI_LEVELS) {
      for (const mode of KANJI_MODES) {
        test(`${view} ${level} ${mode.id}: mọi bài có đủ câu cho một màn`, () => {
          const items = deck(view, level, mode.deck);
          const r = rangeOf(source, level, view);
          assert.deepEqual(r, ranges[view][level]);
          for (const typing of mode.typing ? [true, false] : [false]) {
            for (const lesson of lessonsIn(r)) {
              // chỉ câu thuộc các bài controller tải (lesson ± 4 — chunk thật còn rộng hơn)
              const near = items.filter((it) => lessonsOfItem(it).some((l) => Math.abs(l - lesson) <= 4));
              const round = pickRound(near, lesson, typing, mulberry32(lesson), roundConfig(source, mode));
              const tag = `${view} ${level} bài ${lesson} ${typing ? "gõ" : "chọn"}`;
              assert.ok(round.length >= KANJI_MIN_WORDS, `${tag}: chỉ ${round.length} câu`);
              assert.ok(round.length <= KANJI_ROUND_WORDS, tag);
              assert.equal(new Set(round.map((q) => q.id)).size, round.length, `${tag}: trùng câu`);
              assert.ok(round.some((q) => q.lessons.includes(lesson)), `${tag}: không câu nào của bài`);
              for (const q of round) {
                if (typing) assert.ok(q.keys.length > 0, q.id);
                assert.ok(!q.pool.includes(q.answer), `${q.id}: đáp án lọt vào nhiễu`);
              }
              if (mode.id === "doc") {
                const per = new Map<string, number>();
                for (const q of round) per.set(q.id.split(":")[1]!, (per.get(q.id.split(":")[1]!) ?? 0) + 1);
                assert.ok(Math.max(...per.values()) <= KANJI_READ_PER_CHAR, `${tag}: một chữ quá ${KANJI_READ_PER_CHAR} từ`);
              }
            }
          }
        });
      }
    }
  }

  test("cùng seed → cùng bộ đề", () => {
    const items = deck("gt", "n5", "hv");
    const cfg = roundConfig(source, KANJI_MODES[0]!);
    const ids = (): string[] => pickRound(items, 3, true, mulberry32(9), cfg).map((q) => q.id);
    assert.deepEqual(ids(), ids());
  });
});

describe("gõ Hán-Việt không dấu", () => {
  test("hvKey: bỏ dấu, đ → d, chữ thường", () => {
    assert.equal(hvKey("HỌC"), "hoc");
    assert.equal(hvKey("Đông"), "dong");
    assert.equal(hvKey("  hoc "), "hoc");
    assert.equal(hvKey("NGUYỆT"), "nguyet");
    assert.equal(hvKey(""), null);
    assert.equal(inputKey("hoc", "hv"), "hoc");
    assert.equal(inputKey("gakusei", "kana"), typedKey("gakusei"));
  });

  test("mọi câu Hán-Việt có khóa a–z; khóa trùng được liệt kê", () => {
    let total = 0;
    for (const view of KANJI_VIEWS) {
      for (const level of KANJI_LEVELS) {
        // một màn chỉ chứa chữ một cấp → đếm khóa trùng trong từng cấp
        const owners = new Map<string, Set<string>>();
        for (const it of deck(view, level, "hv")) {
          total++;
          const keys = hvKeys(it);
          assert.ok(keys.length > 0, `${it.id}: ${it.answer} không gõ được`);
          for (const k of keys) (owners.get(k) ?? owners.set(k, new Set()).get(k)!).add(it.id);
        }
        const worst = [...owners].sort((a, b) => b[1].size - a[1].size)[0]!;
        // khóa trùng → bắn viên gần tàu nhất (test dưới); chặn dữ liệu đổi làm trùng quá nhiều
        assert.ok(worst[1].size <= 12, `${view} ${level} khóa ${worst[0]}: ${worst[1].size} chữ`);
      }
    }
    assert.ok(total > 600);
  });

  test("Cách đọc: ≥ 99 % câu gõ được (kana)", () => {
    let ok = 0, total = 0;
    const bad: string[] = [];
    for (const level of KANJI_LEVELS) {
      for (const it of deck("gt", level, "doc")) {
        total++;
        if (toQuestion(it, "kana").keys.length > 0) ok++;
        else bad.push(it.id);
      }
    }
    assert.ok(ok / total >= 0.99, `chỉ ${ok}/${total} gõ được; không gõ được: ${bad.slice(0, 10).join(", ")}`);
  });

  test("phiên gõ Hán-Việt: khóa trùng → bắn viên gần tàu hơn; sai → mất combo, không mất mạng", () => {
    const items = deck("gt", "n5", "hv");
    const pick = (ch: string): QuizItem => items.find((it) => it.id === `k-hv:k-${ch}`)!;
    // 四 TỨ và 子 TỬ cùng khóa "tu"
    const a = toQuestion(pick("四"), "hv");
    const b = toQuestion(pick("子"), "hv");
    assert.deepEqual(a.keys, ["tu"]);
    assert.deepEqual(b.keys, ["tu"]);
    const s = new ShipSession({ answer: "type", rng: mulberry32(1), questions: [a, b], typing: "hv" });
    for (let t = 0; t < 10000 && s.rocks.length < 2; t += 100) s.tick(100);
    assert.equal(s.rocks.length, 2);
    const first = [...s.rocks].sort((x, y) => y.progress - x.progress)[0]!;
    const ev = s.type("TU");
    assert.equal(ev[0]?.type, "shot");
    assert.equal(ev[0]?.type === "shot" && ev[0].rock.uid, first.uid);
    assert.equal(s.type("xyz")[0]?.type, "typo");
    assert.equal(s.combo, 0);
    assert.equal(s.lives, START_LIVES);
  });
});

test("đọc to khi trúng: âm On đầu tiên, không có thì Kun", () => {
  assert.equal(kanjiSay("一 · NHẤT · một\nOn: イチ、イツ\nKun: ひと～、ひと(つ)"), "イチ");
  assert.equal(kanjiSay("X\nKun: ひと～、ひと(つ)"), "ひと");
  assert.equal(kanjiSay(null), null);
  for (const it of deck("gt", "n5", "hv")) assert.ok(kanjiSay(it.explain), `${it.id}: không có âm để đọc`);
});
