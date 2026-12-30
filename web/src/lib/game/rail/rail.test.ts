// Game Bẻ ghi đường ray (plan/be-ghi-duong-ray Q2) — màn và nhánh kiểm trên dữ liệu thật data/conjugation.json.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { loadConjugation } from "../../../test/data.ts";
import { vi } from "../../../i18n/vi.ts";
import { buildConjTable, CONJ_GROUPS, type ConjGroupId, type ConjTable, conjItems, shownText } from "../../quiz/conjugation.ts";
import { isCorrect } from "../../quiz/core.ts";
import { mulberry32 } from "../../quiz/random.ts";
import { emptyStore, recordAnswer } from "../../quiz/wrong.ts";
import { branches, countRailWrong, pickRound, pickWrong, sayOf, type RailQuestion, REVIEW_COUNT, ROUND_SIZE, toRailQuestion } from "./deck.ts";
import { emptyProgress, isUnlocked, parseProgress, recordRound, slotKey, starsAt } from "./progress.ts";
import { SIGN_MAX_LINES, SIGN_MIN_PX, signFontPx, signLines, signPieces } from "./sign-text.ts";
import { ARRIVE_MS, type Branch, LOCK_AT, PASS_MS, type RailEvent, RailSession, START_LIVES, summarize, TRAVEL_MS } from "./session.ts";
import { clampLesson, modesOf, type RailBook, type RailMode, type RailStage, RAIL_GROUPS, RAIL_MODES, stageOfForm, stagesOf } from "./stages.ts";

const data = loadConjugation();
const tables = Object.fromEntries(CONJ_GROUPS.map((g) => [g, buildConjTable(g, data.entries, data.forms, vi.quiz.conj)])) as Record<ConjGroupId, ConjTable>;
const stage = (g: ConjGroupId, mode: RailMode, id: string): RailStage => stagesOf(g, mode).find((s) => s.id === id)!;
const BOOKS: readonly RailBook[] = ["minna", "n3"];

interface Case {
  g: ConjGroupId;
  mode: RailMode;
  st: RailStage;
  book: RailBook;
  name: string;
}
const CASES: Case[] = RAIL_GROUPS.flatMap((g) =>
  modesOf(g).flatMap(({ id: mode }) =>
    stagesOf(g, mode).flatMap((st) =>
      (st.book ? [st.book] : BOOKS).map((book) => ({ g, mode, st, book, name: `${g} ${mode} ${st.id} ${book}` })),
    ),
  ),
);

describe("màn", () => {
  test("bài của màn = bài học thể muộn nhất; mọi thể có trong dữ liệu; ID không trùng", () => {
    for (const g of RAIL_GROUPS) {
      const lesson = new Map(tables[g].forms.map((f) => [f.id, f.lesson ?? 50]));
      const stages = stagesOf(g, "chia");
      assert.equal(new Set(stages.map((s) => s.id)).size, stages.length);
      for (const s of stages) {
        for (const f of s.forms) assert.ok(lesson.has(f), `${g} ${s.id}: không có thể ${f}`);
        const latest = Math.max(...s.forms.map((f) => lesson.get(f)!));
        if (s.id === "tong-hop") assert.equal(s.lesson, 50);
        else assert.equal(s.lesson, latest, `${g} ${s.id}`);
      }
    }
  });

  test("Phân nhóm chỉ có ở động từ", () => {
    assert.deepEqual(RAIL_GROUPS.map((g) => stagesOf(g, "nhom").length), [4, 0, 0]);
    assert.ok(!modesOf("adj-i").some((m) => m.id === "nhom"));
  });

  test("giới hạn bài: nâng lên bài của màn, không quá 50", () => {
    const te = stage("verb", "chia", "te");
    assert.deepEqual([undefined, 5, 13, 14, 30, 99, Number.NaN].map((n) => clampLesson(te, n)), [14, 14, 14, 14, 30, 50, 14]);
    assert.equal(pickRound(tables.verb, te, "chia", { book: "minna", upTo: 13 }, mulberry32(1)).length, ROUND_SIZE);
  });
});

describe("chọn 15 câu (mọi tuyến × màn × chế độ × sách)", () => {
  for (const c of CASES) {
    test(c.name, () => {
      for (const seed of [1, 2, 3]) {
        const round = pickRound(tables[c.g], c.st, c.mode, { book: c.book }, mulberry32(seed));
        assert.equal(round.length, ROUND_SIZE);
        assert.equal(new Set(round.map((q) => q.id)).size, ROUND_SIZE, "lặp câu");
        const kind = { chia: "c-to", nhan: "c-which", nhom: "c-group" }[c.mode];
        assert.ok(round.every((q) => q.kind === kind && q.tags.book === c.book));
        if (c.book === "minna") assert.ok(round.every((q) => Number(q.tags.lesson) <= c.st.lesson));

        const words = new Map<string, number>();
        for (const q of round) words.set(q.id.split(":")[1]!, (words.get(q.id.split(":")[1]!) ?? 0) + 1);
        assert.ok(Math.max(...words.values()) <= 2, "một từ quá 2 lần");
        if (c.g === "verb") assert.deepEqual([...new Set(round.map((q) => q.tags.group))].sort(), ["V1", "V2", "V3"]);

        if (c.mode === "nhom") continue;
        const inStage = round.filter((q) => c.st.forms.includes(String(q.tags.form)));
        const few = c.mode === "nhan" && c.st.forms.length <= 2;
        assert.equal(inStage.length, few ? ROUND_SIZE - REVIEW_COUNT : ROUND_SIZE);
        if (c.mode === "nhan") assert.ok(new Set(round.map((q) => q.answer)).size >= 2, "mọi câu cùng đáp án");
        // chia đều theo thể (thể thật sự có câu)
        const per = new Map<string, number>();
        for (const q of inStage) per.set(String(q.tags.form), (per.get(String(q.tags.form)) ?? 0) + 1);
        assert.ok(Math.max(...per.values()) - Math.min(...per.values()) <= 1, JSON.stringify([...per]));
      }
    });
  }

  test("Nhận thể tu-dien-ta ở bài 19: không ôn なかった (bài 20)", () => {
    for (let seed = 0; seed < 30; seed++) {
      const round = pickRound(tables.verb, stage("verb", "nhan", "tu-dien-ta"), "nhan", { book: "minna" }, mulberry32(seed));
      assert.ok(!round.some((q) => q.tags.form === "nakatta"));
    }
  });

  test("cùng seed → cùng câu + cùng nhánh; khác seed → khác", () => {
    const gen = (seed: number): string => {
      const rng = mulberry32(seed);
      const round = pickRound(tables.verb, stage("verb", "chia", "tong-hop"), "chia", { book: "minna" }, rng);
      return JSON.stringify(round.map((q) => [q.id, branches(q, rng)]));
    };
    assert.equal(gen(7), gen(7));
    assert.notEqual(gen(7), gen(8));
  });
});

describe("3 nhánh (mọi câu của màn Tổng hợp và Phân nhóm)", () => {
  const all = (g: ConjGroupId, mode: RailMode): RailQuestion[] => {
    const forms = mode === "nhom" ? [] : stage(g, mode, "tong-hop").forms;
    const quiz = RAIL_MODES.find((m) => m.id === mode)!.quiz;
    return BOOKS.flatMap((book) => conjItems(tables[g], { book, forms, kinds: [quiz] })).map((q) => toRailQuestion(tables[g], q));
  };
  for (const g of RAIL_GROUPS)
    for (const { id: mode } of modesOf(g))
      test(`${g} ${mode}`, () => {
        const rng = mulberry32(5);
        const at = [0, 0, 0];
        const questions = all(g, mode);
        assert.ok(questions.length > 0);
        for (const q of questions) {
          const { options, correct } = branches(q, rng);
          assert.equal(options.length, 3, q.id);
          assert.equal(new Set(options.map(shownText)).size, 3, `${q.id}: nhánh trùng chữ`);
          assert.deepEqual(options.map((o) => isCorrect(q, o)), [0, 1, 2].map((i) => i === correct), `${q.id}: ${options.join(" / ")}`);
          at[correct]!++;
          if (mode === "chia") {
            const bad = options.filter((o) => q.bad.includes(o)).length;
            assert.equal(bad, Math.min(2, q.bad.length), `${q.id}: bỏ sót dạng chia sai`);
            // ら抜き (食べれる) không bao giờ là nhánh sai
            const pot = tables[g].rows.find((r) => r.id === q.id.split(":")[1])!.forms.potential?.[0];
            if (pot?.endsWith("られる")) assert.ok(!options.map(shownText).includes(shownText(`${pot.slice(0, -3)}れる`)), q.id);
          }
        }
        // vị trí đúng trộn đều (Phân nhóm: cố định I / II / III)
        if (mode === "nhom") assert.deepEqual(branches(questions[0]!, rng).options, ["Nhóm I", "Nhóm II", "Nhóm III"]);
        else for (const n of at) assert.ok(n / questions.length > 0.25, at.join("/"));
      });

  test("Nhận thể: cùng một câu không luôn đi với cùng một cặp nhiễu", () => {
    const q = all("verb", "nhan").find((x) => x.tags.form === "te")!;
    const rng = mulberry32(3);
    const pairs = new Set(Array.from({ length: 40 }, () => [...branches(q, rng).options].sort().join("/")));
    assert.ok(pairs.size >= 4, String(pairs.size));
  });
});

// ---------------------------------------------------------------- luật chơi

const ROUND = pickRound(tables.verb, stage("verb", "chia", "te"), "chia", { book: "minna" }, mulberry32(1));
const session = (speed = 1, questions = ROUND): RailSession => {
  const s = new RailSession({ questions, rng: mulberry32(2), speed });
  s.start();
  return s;
};
const right = (s: RailSession): Branch => s.junction!.options.correct as Branch;
const wrong = (s: RailSession): Branch => ((right(s) + 1) % 3) as Branch;
const types = (ev: RailEvent[]): string[] => ev.map((e) => e.type);
/** Trả lời ngã rẽ hiện tại rồi chạy tới ngã rẽ kế / hết màn. */
function answer(s: RailSession, ok: boolean): RailEvent[] {
  s.select(ok ? right(s) : wrong(s));
  const ev = [...s.commit(), ...s.tick((s.junction!.travelMs * (1 - s.progress)) / 5 + 1)];
  ev.push(...(s.phase === "derail" ? s.resume() : s.tick(PASS_MS)));
  return ev;
}
/** Chơi hết màn; `miss(n)` = trả lời sai ngã rẽ chính thứ n. Câu quay lại luôn đúng. */
function play(s: RailSession, miss: (n: number) => boolean): void {
  for (let i = 0; i < 100 && s.phase !== "arrive" && !s.isOver; i++) answer(s, s.junction!.retry || !miss(s.number));
  s.tick(ARRIVE_MS);
}

describe("RailSession", () => {
  test("đúng hết → vào ga, 3★; điểm 10 + 2 mỗi bậc combo, tối đa 10 bậc", () => {
    const s = session();
    play(s, () => false);
    const sum = summarize(s);
    assert.deepEqual([sum.won, sum.stars, sum.correct, sum.total, sum.bestCombo, s.lives], [true, 3, 15, 15, 15, START_LIVES]);
    // bậc 0..10 rồi giữ 10: 15×10 + 2×(0+1+…+10 + 4×10)
    assert.equal(sum.score, 150 + 2 * (55 + 40));
    assert.deepEqual(sum.missed, []);
  });

  test("sai 3 câu → 2★; sai 4 câu → 1★; sai 5 câu → thua 0★", () => {
    const stars = [3, 4, 5].map((n) => {
      const s = session();
      play(s, (k) => k <= n);
      const sum = summarize(s);
      assert.equal(s.isOver, true);
      assert.equal(sum.missed.length, n);
      return [sum.won, sum.stars];
    });
    assert.deepEqual(stars, [[true, 2], [true, 1], [false, 0]]);
  });

  test("chậm hơn Vừa → tối đa 2★; Nhanh vẫn 3★", () => {
    const at = (speed: number): number => {
      const s = session(speed);
      play(s, () => false);
      return summarize(s).stars;
    };
    assert.deepEqual([1.5, 2, 1, 0.75].map(at), [2, 2, 3, 3]);
  });

  test("đổi ý trước điểm chốt; sau điểm chốt bị khóa", () => {
    const s = session();
    const t = s.junction!.travelMs;
    s.select(wrong(s));
    s.tick(t * 0.5);
    assert.deepEqual(types(s.select(right(s))), ["switch"]);
    assert.deepEqual(s.select(right(s)), []);
    assert.deepEqual(types(s.tick(t * (LOCK_AT - 0.5) + 1)), ["lock"]);
    assert.equal(s.phase, "locked");
    assert.deepEqual([...s.select(wrong(s)), ...s.shift(1), ...s.shift(-1), ...s.commit()], []);
    assert.deepEqual(types(s.tick(t * (1 - LOCK_AT))), ["pass"]);
  });

  test("← → khi chưa chọn lấy nhánh ngoài cùng; không vượt biên", () => {
    const s = session();
    s.shift(-1);
    assert.equal(s.selected, 0);
    assert.deepEqual(s.shift(-1), []);
    s.shift(1);
    assert.equal(s.selected, 1);
    const s2 = session();
    s2.shift(1);
    assert.equal(s2.selected, 2);
    assert.deepEqual(s2.shift(1), []);
  });

  test("chốt khi chưa chọn: bỏ qua; chốt sớm: tàu tăng tốc", () => {
    const s = session();
    assert.deepEqual(s.commit(), []);
    assert.equal(s.phase, "run");
    s.select(right(s));
    assert.deepEqual(types(s.commit()), ["lock"]);
    assert.deepEqual(types(s.tick(s.junction!.travelMs / 5 + 1)), ["pass"]);
  });

  test("không chọn → trật ray, mất mạng + combo, dừng thời gian tới khi resume", () => {
    const s = session();
    answer(s, true);
    const q = s.junction!.q;
    const ev = s.tick(60_000);
    assert.deepEqual(types(ev), ["lock", "derail"]);
    assert.deepEqual([s.lives, s.combo, s.results.get(q.id)], [START_LIVES - 1, 0, false]);
    assert.deepEqual(s.tick(60_000), []);
    assert.equal(s.phase, "derail");
    assert.deepEqual(types(s.resume()), ["junction"]);
    assert.deepEqual(s.resume(), []);
  });

  test("pass không tính giờ và không nhận lựa chọn; ngã rẽ kế bắt đầu từ 0", () => {
    const s = session();
    const first = s.junction!;
    s.select(right(s));
    s.commit();
    s.tick(first.travelMs / 5 + 0.001);
    assert.equal(s.phase, "pass");
    assert.deepEqual(s.select(0), []);
    assert.deepEqual(s.tick(PASS_MS - 10), []);
    assert.equal(s.junction, first);
    assert.deepEqual(types(s.tick(10)), ["junction"]);
    assert.ok(s.progress < 0.001);
    assert.equal(s.selected, null);
  });

  test("câu sai quay lại sau 3 ngã rẽ, đúng 1 lần, không cộng điểm / combo, không đổi kết quả", () => {
    const s = session();
    const q = s.junction!.q;
    answer(s, false);
    for (let i = 0; i < 3; i++) {
      assert.equal(s.junction!.retry, false);
      answer(s, true);
    }
    assert.equal(s.junction!.retry, true);
    assert.equal(s.junction!.q.id, q.id);
    const before = [s.score, s.combo, s.number];
    answer(s, true);
    assert.deepEqual([s.score, s.combo, s.number - 1], before);
    assert.equal(s.results.get(q.id), false);
    let again = 0;
    while (s.phase !== "arrive") {
      if (s.junction!.q.id === q.id) again++;
      answer(s, true);
    }
    assert.equal(again, 0);
  });

  test("câu quay lại mà sai: vẫn mất mạng, không quay lại nữa", () => {
    const s = session();
    const id = s.junction!.q.id;
    answer(s, false);
    for (let i = 0; i < 3; i++) answer(s, true);
    answer(s, false);
    assert.equal(s.lives, START_LIVES - 2);
    while (s.phase !== "arrive") {
      assert.notEqual(s.junction!.q.id, id);
      answer(s, true);
    }
  });

  test("sai ở cuối màn: câu quay lại ra ngay, câu sai trước ra trước, rồi mới vào ga", () => {
    const s = session();
    while (s.number < 14) answer(s, true);
    const a = s.junction!.q.id;
    answer(s, false);
    const b = s.junction!.q.id;
    answer(s, false);
    assert.deepEqual([s.junction!.retry, s.junction!.q.id], [true, a]);
    answer(s, true);
    assert.deepEqual([s.junction!.retry, s.junction!.q.id], [true, b]);
    assert.ok(types(answer(s, true)).includes("arrive"));
    assert.deepEqual(s.tick(ARRIVE_MS - 10), []);
    assert.deepEqual(types(s.tick(20)), ["over"]);
    assert.equal(s.won, true);
  });

  test("hết 5 mạng: hiện lời giải trước (derail), resume mới kết thúc", () => {
    const s = session();
    for (let i = 0; i < START_LIVES - 1; i++) answer(s, false);
    s.tick(60_000);
    assert.deepEqual([s.phase, s.lives], ["derail", 0]);
    assert.deepEqual(s.resume(), [{ type: "over", won: false }]);
    assert.deepEqual([...s.tick(1000), ...s.quit(), ...s.commit()], []);
  });

  test("3 chặng × 5, nhanh dần, nhân hệ số tốc độ; Phân nhóm nhanh hơn", () => {
    const times = (s: RailSession): number[] => {
      const out: number[] = [];
      while (s.phase !== "arrive") {
        out.push(s.junction!.travelMs);
        answer(s, true);
      }
      return out;
    };
    const each = (t: readonly number[], k = 1): number[] => t.flatMap((x) => Array<number>(5).fill(x * k));
    assert.deepEqual(times(session()), each(TRAVEL_MS.form));
    assert.deepEqual(times(session(2)), each(TRAVEL_MS.form, 2));
    const group = pickRound(tables.verb, stage("verb", "nhom", "nhom-14"), "nhom", { book: "minna" }, mulberry32(1));
    assert.deepEqual(times(session(1, group)), each(TRAVEL_MS.group));
  });

  test("bỏ dở → thua, 0★", () => {
    const s = session();
    answer(s, true);
    assert.deepEqual(s.quit(), [{ type: "over", won: false }]);
    assert.equal(summarize(s).stars, 0);
  });
});

// ---------------------------------------------------------------- tiến độ (Q3)

describe("tiến độ jp:game:rail", () => {
  test("hỏng / sai phiên bản → rỗng; slot lạ bị bỏ; giá trị bị kẹp", () => {
    for (const raw of [null, "", "{", "null", "[]", '{"v":2,"stars":{"dong-tu-te-chia":3}}']) assert.deepEqual(parseProgress(raw), emptyProgress());
    const p = parseProgress(JSON.stringify({ v: 1, stars: { "dong-tu-te-chia": 9, "dong-tu-la-chia": 3, "tinh-tu-i-te-chia": 1, "dong-tu-nhom-14-nhom": "3" }, best: { "dong-tu-te-chia": -5 }, speed: "x", sfx: false }));
    assert.deepEqual(p.stars, { "dong-tu-te-chia": 3 });
    assert.deepEqual(p.best, { "dong-tu-te-chia": 0 });
    assert.deepEqual([p.speed, p.sfx, p.music, p.unlockAll], ["vua", false, true, false]);
    assert.deepEqual(parseProgress(JSON.stringify(p)), p);
  });

  test("giữ kết quả tốt nhất, không sửa bản cũ", () => {
    const a = recordRound(emptyProgress(), "verb", "te", "chia", 3, 200);
    const b = recordRound(a, "verb", "te", "chia", 1, 250);
    assert.equal(slotKey("verb", "nhom-14", "nhom"), "dong-tu-nhom-14-nhom");
    assert.deepEqual([starsAt(b, "verb", "te", "chia"), b.best["dong-tu-te-chia"], a.best["dong-tu-te-chia"]], [3, 250, 200]);
  });

  test("mở khóa: Chia / Nhận chung một chuỗi, Phân nhóm chuỗi riêng, N3 luôn mở", () => {
    const open = (p: ReturnType<typeof emptyProgress>, g: ConjGroupId, mode: RailMode): string[] =>
      stagesOf(g, mode).filter((s) => isUnlocked(p, g, s, mode)).map((s) => s.id);
    const p0 = emptyProgress();
    assert.deepEqual(open(p0, "verb", "chia"), ["lich-su"]);
    assert.deepEqual(open(p0, "verb", "nhom"), ["nhom-14", "nhom-n3"]);
    const p1 = recordRound(p0, "verb", "lich-su", "nhan", 1, 10);
    assert.deepEqual(open(p1, "verb", "chia"), ["lich-su", "te"]);
    assert.deepEqual(open(p1, "adj-i", "chia"), ["lich-su"]);
    assert.deepEqual(open(p1, "verb", "nhom"), ["nhom-14", "nhom-n3"]);
    assert.deepEqual(open(recordRound(p0, "verb", "nhom-14", "nhom", 1, 10), "verb", "nhom"), ["nhom-14", "nhom-25", "nhom-n3"]);
    assert.deepEqual(open(recordRound(p0, "verb", "lich-su", "chia", 0, 10), "verb", "chia"), ["lich-su"]);
    assert.equal(open({ ...p0, unlockAll: true }, "verb", "chia").length, stagesOf("verb", "chia").length);
  });
});

describe("chữ trên biển", () => {
  test("chỗ ngắt: giữa cụm Hán / kana, trước じゃ・ありません・ません・でした", () => {
    const cut = (r: string): string => signPieces(r).map((p) => p.text).join("|");
    assert.equal(cut("ハンサムじゃありませんでした"), "ハンサム|じゃ|ありません|でした");
    assert.equal(cut("{楽|たの}しみにしていませんでした"), "楽|しみにしてい|ません|でした");
    assert.equal(cut("{書|か}いて"), "書|いて");
  });

  test("mọi dạng + dạng chia sai vừa biển ở màn 375px: ≤ 3 dòng, ≥ 12px", () => {
    const width = 103; // bề ngang chữ hẹp nhất của một biển ở 375px (cỡ chữ Đại: 104px)
    for (const g of CONJ_GROUPS)
      for (const r of tables[g].rows)
        for (const [form, [ruby]] of Object.entries(r.forms))
          for (const text of [ruby, ...toRailQuestion(tables[g], { id: `c-to:${r.id}:${form}`, kind: "c-to", tags: { form } } as unknown as RailQuestion).bad]) {
            const px = signFontPx(text, width, 20);
            assert.ok(px >= SIGN_MIN_PX && px <= 20);
            assert.ok(signLines(text, width / px) <= SIGN_MAX_LINES, `${text} @${px}px`);
          }
  });
});

// ---------------------------------------------------------------- câu hay sai, lối vào, đọc từ (Q5)

describe("câu hay sai", () => {
  const adj = Object.fromEntries(data.entries.filter((e) => e.kind === "Ai" || e.kind === "An").map((e) => [e.vocab_id, e.kind === "Ai" ? "adj-i" : "adj-na"])) as Record<string, ConjGroupId>;
  const split = (g: ConjGroupId): ConjTable[] => BOOKS.map((b) => ({ ...tables[g], rows: tables[g].rows.filter((r) => r.book === b) }));
  const ids = (g: ConjGroupId, quiz: "chia" | "the" | "nhom", book: RailBook, n: number): string[] =>
    conjItems(tables[g], { book, kinds: [quiz] }).slice(-n).map((q) => q.id);
  const storeOf = (list: readonly string[]) => list.reduce((s, id, i) => recordAnswer(s, id, false, i + 1).store, emptyStore());

  test("trộn Minna + N3 đều sinh lại được câu; đúng nhóm từ × chế độ", () => {
    const verbs = [...ids("verb", "chia", "minna", 4), ...ids("verb", "chia", "n3", 3)];
    const store = storeOf([...verbs, ...ids("adj-i", "chia", "minna", 2), ...ids("adj-na", "the", "n3", 1), ...ids("verb", "nhom", "n3", 2), "v-read:mn-01-001"]);
    const counts = RAIL_GROUPS.map((g) => modesOf(g).map((m) => countRailWrong(store, g, m.id, adj)));
    assert.deepEqual(counts, [[7, 0, 2], [2, 0], [0, 1]]);
    const round = pickWrong(split("verb"), "chia", store, mulberry32(1));
    assert.deepEqual(round.map((q) => q.id).sort(), [...verbs].sort());
    for (const q of round) assert.equal(branches(q, mulberry32(1)).options.length, 3);
    assert.equal(pickWrong(split("adj-na"), "nhan", store, mulberry32(1)).length, 1);
    assert.deepEqual(pickWrong(split("adj-na"), "chia", store, mulberry32(1)), []);
  });

  test("nhiều hơn 15 câu: lấy 15 câu sai nhiều nhất; ID không còn trong dữ liệu bị bỏ qua", () => {
    const many = ids("verb", "chia", "minna", 30);
    let store = storeOf([...many, "c-to:mn-99-999:te"]);
    for (const id of many.slice(0, 15)) store = recordAnswer(store, id, false, 1).store;
    assert.deepEqual(pickWrong(split("verb"), "chia", store, mulberry32(1)).map((q) => q.id).sort(), many.slice(0, 15).sort());
  });

  test("màn 1 câu vẫn chơi hết được", () => {
    const s = session(1, pickWrong(split("verb"), "chia", storeOf(ids("verb", "chia", "n3", 1)), mulberry32(1)));
    play(s, () => true);
    assert.deepEqual([s.won, s.correct, s.total], [true, 0, 1]);
  });
});

test("thể → màn riêng của nó; thể không hỏi → null", () => {
  assert.equal(stageOfForm("verb", "passive")?.id, "bi-dong");
  assert.equal(stageOfForm("adj-na", "attributive")?.id, "lich-su");
  assert.deepEqual([stageOfForm("verb", "masu"), stageOfForm("adj-i", "plain")], [null, null]);
});

test("đọc to: luôn là kana tiếng Nhật — Nhận thể đọc đề, không đọc tên thể", () => {
  for (const c of CASES)
    for (const q of pickRound(tables[c.g], c.st, c.mode, { book: c.book }, mulberry32(4))) assert.match(sayOf(q), /^[ぁ-ゖァ-ヺー・～\s]+$/u, q.id);
});
