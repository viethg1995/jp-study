// Lõi Phi thuyền chữ (plan/phi-thuyen-chu Q2) — chạy trên deck quiz từ vựng thật (Minna + N3).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { loadListenableIds } from "../../../test/audio-data.ts";
import { loadVocab } from "../../../test/data.ts";
import { mulberry32 } from "../../quiz/random.ts";
import { toKana } from "../../quiz/romaji.ts";
import { typedKey } from "../../quiz/typing.ts";
import type { QuizItem } from "../../quiz/types.ts";
import { type VocabKindSlug, buildVocabDeck } from "../../quiz/vocab.ts";
import { emptyStore, recordAnswer } from "../../quiz/wrong.ts";
import { pickRound, pickWrong, type ShipQuestion, toQuestion, typingKeys } from "./deck.ts";
import { LEVEL_LESSONS, MIN_WORDS, ROUND_WORDS, SHIP_MODES, START_LIVES, VOCAB_LEVELS, WAVES, lessonsOf } from "./levels.ts";
import { emptyProgress, isUnlocked, parseProgress, recordRound } from "./progress.ts";
import { ShipSession, type ShipEvent, summarize } from "./session.ts";

const all = loadVocab();
const audioIds = loadListenableIds();
const decks = new Map<string, QuizItem[]>();
const deck = (level: (typeof VOCAB_LEVELS)[number], slug: VocabKindSlug): QuizItem[] => {
  const k = `${level}-${slug}`;
  if (!decks.has(k)) decks.set(k, buildVocabDeck(all, level, slug, [], audioIds).items);
  return decks.get(k)!;
};

/** Romaji gõ được từ kana (để test chế độ gõ không phụ thuộc bảng romaji ngược): toKana nhận cả kana. */
const typeOf = (q: ShipQuestion): string => q.keys[0]!;

describe("đề từ deck quiz", () => {
  for (const level of VOCAB_LEVELS) {
    for (const mode of SHIP_MODES) {
      test(`${level} ${mode.label}: mọi bài có đủ từ cho một màn`, () => {
        const items = deck(level, mode.deck);
        assert.ok(items.length > 0);
        for (const lesson of lessonsOf(level)) {
          const typing = mode.typable;
          const round = pickRound(items, lesson, typing, mulberry32(lesson));
          assert.ok(round.length >= Math.min(MIN_WORDS, 1), `${level} bài ${lesson}: không có từ`);
          assert.ok(round.length <= ROUND_WORDS);
          assert.equal(new Set(round.map((q) => q.id)).size, round.length, "trùng từ");
          for (const q of round) {
            assert.ok(q.lessons.some((l) => l <= lesson), `${q.id}: từ bài sau bài ${lesson}`);
            if (typing) assert.ok(q.keys.length > 0);
          }
        }
      });
    }
  }

  test("câu gõ được: mọi dạng gõ là kana, toKana(kana) giữ nguyên", () => {
    let typable = 0, total = 0;
    for (const level of VOCAB_LEVELS) {
      for (const slug of ["doc", "tu"] as const) {
        for (const it of deck(level, slug)) {
          total++;
          const keys = typingKeys(it);
          if (keys.length === 0) continue;
          typable++;
          for (const k of keys) assert.equal(typedKey(k), k, `${it.id}: ${k}`);
        }
      }
    }
    // phần lớn câu đọc / từ phải gõ được (câu có ký hiệu lạ / chữ Latin → chỉ chọn)
    assert.ok(typable / total > 0.9, `chỉ ${typable}/${total} câu gõ được`);
  });

  test("romaji → khớp dạng gõ (がくせい, テレビ = てれび)", () => {
    assert.equal(typedKey("gakusei"), "がくせい");
    assert.deepEqual(typingKeys({ answer: "{先生|せんせい}", accepted: [] }), ["せんせい"]);
    assert.deepEqual(typingKeys({ answer: "テレビ", accepted: [] }), ["てれび"]);
    assert.equal(typedKey("terebi"), "てれび");
    assert.deepEqual(typingKeys({ answer: "CD", accepted: [] }), []);
    assert.equal(toKana("shinbun", true), "しんぶん");
  });

  test("Nghe: câu nào cũng có audio", () => {
    for (const level of VOCAB_LEVELS) for (const it of deck(level, "nghe")) assert.ok(toQuestion(it).audio?.src.endsWith(".mp3"));
  });

  test("Từ hay sai: chỉ câu đã sai, sai nhiều trước", () => {
    const items = deck("n5", "doc");
    let store = emptyStore();
    store = recordAnswer(store, items[3]!.id, false, 10).store;
    store = recordAnswer(store, items[7]!.id, false, 20).store;
    store = recordAnswer(store, items[7]!.id, false, 30).store;
    const qs = pickWrong(items, store, true, mulberry32(1));
    assert.deepEqual(qs.map((q) => q.id), [items[7]!.id, items[3]!.id]);
  });
});

const round = (typing: boolean, n = 6): ShipQuestion[] => pickRound(deck("n5", "doc"), 5, typing, mulberry32(42)).slice(0, n);

/** Tua thời gian từng bước 100ms, gom sự kiện. */
function run(s: ShipSession, ms: number, onEvent?: (e: ShipEvent) => void): ShipEvent[] {
  const out: ShipEvent[] = [];
  for (let t = 0; t < ms && !s.isOver; t += 100) {
    for (const e of s.tick(100)) {
      out.push(e);
      onEvent?.(e);
    }
  }
  return out;
}

describe("phiên chơi — gõ", () => {
  test("cùng seed → cùng lịch sóng; số thiên thạch cùng lúc ≤ maxActive", () => {
    const lanes = (): number[] => {
      const s = new ShipSession({ answer: "type", rng: mulberry32(7), questions: round(true, 12) });
      const ls: number[] = [];
      run(s, 60000, (e) => {
        if (e.type === "spawn") ls.push(e.rock.lane);
        assert.ok(s.rocks.length <= Math.max(...WAVES.type.map((w) => w.maxActive)));
      });
      return ls;
    };
    assert.deepEqual(lanes(), lanes());
  });

  test("gõ đúng → bắn trúng, combo tăng; gõ sai → mất combo, không mất mạng", () => {
    const qs = round(true);
    const s = new ShipSession({ answer: "type", rng: mulberry32(1), questions: qs });
    s.tick(100);
    assert.equal(s.rocks.length, 1);
    const ev = s.type(typeOf(s.rocks[0]!.q));
    assert.equal(ev[0]?.type, "shot");
    assert.equal(s.combo, 1);
    s.tick(100);
    assert.equal(s.type("zzzz")[0]?.type, "typo");
    assert.equal(s.combo, 0);
    assert.equal(s.lives, START_LIVES);
  });

  test("hai thiên thạch cùng cách đọc → bắn viên gần tàu hơn", () => {
    const q = round(true, 1)[0]!;
    const twin: ShipQuestion = { ...q, id: `${q.id}-b` };
    const s = new ShipSession({ answer: "type", rng: mulberry32(3), questions: [q, twin] });
    run(s, 3200);
    assert.equal(s.rocks.length, 2);
    const ev = s.type(typeOf(q));
    assert.equal(ev[0]?.type === "shot" && ev[0].rock.q.id, q.id);
  });

  test("để thiên thạch chạm tàu → mất mạng, từ tính sai; hết mạng → thua, 0 sao", () => {
    const s = new ShipSession({ answer: "type", rng: mulberry32(5), questions: round(true) });
    run(s, 120000);
    assert.ok(s.isOver);
    assert.equal(s.lives, 0);
    const sum = summarize(s);
    assert.equal(sum.won, false);
    assert.equal(sum.stars, 0);
    assert.ok(sum.missed.length >= 1);
  });

  test("trùm = các từ sai; bắn hết → thắng", () => {
    const qs = round(true, 4);
    const s = new ShipSession({ answer: "type", rng: mulberry32(9), questions: qs });
    let skipped = false;
    run(s, 200000, (e) => {
      if (e.type === "spawn") {
        // để từ đầu tiên chạm tàu, bắn ngay các từ còn lại
        if (!skipped) skipped = true;
        else s.type(typeOf(e.rock.q));
      }
      if (e.type === "boss") {
        assert.equal(s.boss!.max, 1);
        assert.equal(s.boss!.queue[0]!.id, qs[0]!.id);
        const ev = s.type(typeOf(s.boss!.queue[0]!));
        assert.ok(ev.some((x) => x.type === "over" && x.won));
      }
    });
    const sum = summarize(s);
    assert.equal(sum.won, true);
    assert.equal(sum.correct, 3);
    assert.equal(sum.crashes, 1);
    assert.equal(sum.stars, 1); // 3/4 < 80%
  });

  test("đúng hết, không chạm tàu → 3 sao (trùm 5 từ đầu khi không sai)", () => {
    const qs = round(true, 6);
    const s = new ShipSession({ answer: "type", rng: mulberry32(11), questions: qs });
    run(s, 200000, (e) => {
      if (e.type === "spawn") s.type(typeOf(e.rock.q));
      if (e.type === "boss") {
        assert.equal(s.boss!.max, 5);
        while (!s.isOver) s.type(typeOf(s.boss!.queue[0]!));
      }
    });
    const sum = summarize(s);
    assert.equal(sum.stars, 3);
    assert.equal(sum.correct, 6);
  });
});

describe("phiên chơi — chọn", () => {
  test("1 thiên thạch mỗi lúc, 4 lựa chọn có đúng 1 đáp án; chọn sai → tính sai + lao nhanh hơn", () => {
    const qs = pickRound(deck("n5", "nghe"), 3, false, mulberry32(2)).slice(0, 5);
    const s = new ShipSession({ answer: "pick", rng: mulberry32(2), questions: qs });
    s.tick(100);
    assert.equal(s.rocks.length, 1);
    const o = s.targetOptions!;
    assert.equal(o.options.length, 4);
    const before = s.rocks[0]!.travelMs;
    const wrong = o.correct === 0 ? 1 : 0;
    assert.equal(s.choose(wrong)[0]?.type, "miss");
    assert.ok(s.rocks[0]!.travelMs < before);
    assert.equal(s.choose(o.correct)[0]?.type, "shot");
    assert.equal(s.results.get(qs[0]!.id), false);
    s.tick(100);
    assert.equal(s.rocks.length, 1);
  });

  test("trùm ở chế độ chọn: chọn sai → câu xuống cuối hàng, chọn đúng hết → thắng", () => {
    const qs = round(false, 3);
    const s = new ShipSession({ answer: "pick", rng: mulberry32(4), questions: qs });
    run(s, 100000, (e) => {
      if (e.type === "spawn") {
        const o = s.targetOptions!;
        s.choose(o.correct === 0 ? 1 : 0);
        s.choose(o.correct);
      }
      if (e.type === "boss") {
        assert.equal(s.boss!.max, 3);
        const first = s.boss!.queue[0]!.id;
        const o = s.targetOptions!;
        s.choose(o.correct === 0 ? 1 : 0);
        assert.notEqual(s.boss!.queue[0]!.id, first);
        while (!s.isOver) s.choose(s.targetOptions!.correct);
      }
    });
    assert.equal(summarize(s).won, true);
    assert.equal(summarize(s).correct, 0);
  });
});

describe("tiến độ jp:game:ship", () => {
  test("parse hỏng / sai phiên bản → rỗng; giữ sao tốt nhất", () => {
    assert.deepEqual(parseProgress("{"), emptyProgress());
    assert.deepEqual(parseProgress('{"v":9}'), emptyProgress());
    let p = recordRound(emptyProgress(), "n5", 3, "doc", 2, 100);
    p = recordRound(p, "n5", 3, "doc", 1, 50);
    const back = parseProgress(JSON.stringify({ ...p, stars: { ...p.stars, "xx-1-doc": 3 }, answer: "pick" }));
    assert.deepEqual(back.stars, { "n5-3-doc": 2 });
    assert.equal(back.best["n5-3-doc"], 100);
    assert.equal(back.answer, "pick");
  });

  test("mở khóa: bài đầu cấp luôn mở, bài sau cần ≥ 1 sao bài trước", () => {
    const p = emptyProgress();
    assert.ok(isUnlocked(p, "n5", 1));
    assert.ok(isUnlocked(p, "n4", 26));
    assert.ok(isUnlocked(p, "n3", 1));
    assert.ok(!isUnlocked(p, "n5", 2));
    assert.ok(!isUnlocked(p, "n5", 26), "ngoài khoảng N5");
    const q = recordRound(p, "n5", 1, "nghe", 1, 10);
    assert.ok(isUnlocked(q, "n5", 2));
    assert.ok(!isUnlocked(q, "n5", 3));
    assert.ok(isUnlocked({ ...p, unlockAll: true }, "n4", LEVEL_LESSONS.n4.to));
  });
});
