// Quiz cặp từ (plan/cap-tu Q5) trên toàn bộ dữ liệu thật.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { loadConjugation, loadVocab, loadWordPairs } from "../../test/data.ts";
import { makeOptions } from "./core.ts";
import { mulberry32 } from "./random.ts";
import { checkDeck, rubyForms } from "./validate.ts";
import { vi } from "../../i18n/vi.ts";
import { buildWordPairDeck, inflect, SAME_SENSE, tooClose } from "./word-pairs.ts";

const file = loadWordPairs();
const posOf = new Map(loadVocab().map((e) => [e.id, e.pos.code] as const));
const teOf = new Map(loadConjugation().entries.flatMap((e) => e.forms.filter((f) => f.form === "te").map((f) => [e.vocab_id, f.kana] as const)));
const { items, dropped } = buildWordPairDeck(file, posOf, teOf, vi);
const byId = new Map(items.map((q) => [q.id, q]));
const get = (id: string) => byId.get(id) ?? assert.fail(id);
const text = (s: string): string => rubyForms(s).text;
const pair = (id: string) => file.pairs.find((p) => p.id === id)!;

describe("quiz cặp từ trên dữ liệu thật", () => {
  test("đủ câu cho mọi cặp, không bỏ câu nào, checkDeck 0 lỗi", () => {
    assert.deepEqual(dropped, []);
    assert.deepEqual(checkDeck(items), []);
    const n = (f: (p: (typeof file.pairs)[number]) => boolean): number => file.pairs.filter(f).length * 2;
    const count = Object.fromEntries([...Map.groupBy(items, (q) => q.kind)].map(([k, v]) => [k, v.length]));
    assert.deepEqual(count, {
      "v-anto": n((p) => p.kind === "antonym"),
      "v-mate": n((p) => p.kind === "counterpart"),
      "v-trans-verb": n((p) => p.kind === "transitivity"),
      "v-trans": n((p) => p.particle_contrast),
    });
  });

  test("ID cố định: loại:cặp:vế được hỏi", () => {
    for (const q of items) assert.match(q.id, /^v-(anto|mate|trans|trans-verb):wp-[a-z-]+:[ab]$/);
    assert.equal(text(get("v-anto:wp-ookii-chiisai:a").answer), "小さい");
    assert.equal(text(get("v-anto:wp-ookii-chiisai:b").answer), "大きい");
  });

  test("nhiễu không gần nghĩa với đáp án, trừ nhiễu ghim", () => {
    const members = file.pairs.flatMap((p) => [p.a, p.b]);
    for (const q of items.filter((x) => x.kind === "v-anto" || x.kind === "v-mate")) {
      const [, pid, side] = q.id.split(":");
      const right = pair(pid!)[side === "a" ? "b" : "a"];
      for (const w of q.pool) if (w !== q.pin) for (const m of members.filter((x) => x.ruby === w)) assert.ok(!tooClose(m, right, "vi"), `${q.id}: ${w}`);
    }
  });

  test("từ nhiều nghĩa: gợi ý nghĩa, từ của nghĩa kia không làm nhiễu; cùng nghĩa → cũng đúng", () => {
    const q = get("v-anto:wp-takai-yasui:a");
    assert.equal(q.hint, "nghĩa: đắt");
    assert.ok(!q.pool.map(text).includes("低い"));
    assert.deepEqual(get("v-mate:wp-ani-ane:a").accepted.map(text), ["弟"]);
    assert.ok(!get("v-mate:wp-ani-ane:a").pool.map(text).some((w) => ["弟", "妹"].includes(w)));
    assert.deepEqual(get("v-anto:wp-kiru-nugu:b").accepted.map(text), ["はきます"]);
    assert.equal(get("v-anto:wp-ookii-chiisai:a").hint, null);
  });

  test("đi cặp: 奥さん luôn có 妻 làm nhiễu và ngược lại", () => {
    assert.equal(text(get("v-mate:wp-goshujin-okusan:a").pin!), "妻");
    assert.equal(text(get("v-mate:wp-otto-tsuma:a").pin!), "奥さん");
    assert.equal(text(get("v-mate:wp-oji-oba:a").pin!), "おばさん");
  });

  test("が / を: 2 lựa chọn; tự động từ → が, tha động từ → を; bỏ cặp chỉ di chuyển", () => {
    assert.equal(get("v-trans:wp-shimaru-shimeru:a").prompt, "ドア＿＿＿[[{閉|し}まります]]。");
    for (const q of items.filter((x) => x.kind === "v-trans")) {
      assert.deepEqual([q.answer, ...q.pool], q.id.endsWith(":a") ? ["が", "を"] : ["を", "が"]);
      assert.equal(q.prompt.split("＿＿＿").length, 2);
    }
    assert.ok(!byId.has("v-trans:wp-wataru-watasu:a") && byId.has("v-trans-verb:wp-wataru-watasu:a"));
  });

  test("điền động từ: vế kia cùng thể luôn nằm trong 4 lựa chọn; có câu dịch", () => {
    const rng = mulberry32(7);
    for (const q of items.filter((x) => x.kind === "v-trans-verb")) {
      assert.ok(q.hint, q.id);
      const { options } = makeOptions(q, rng);
      assert.equal(options.length, 4);
      assert.ok(options.includes(q.pin!), q.id);
      const tail = text(q.answer).match(/(ます|ました)$/)?.[0] ?? /[てで]$/;
      for (const o of options) assert.ok(typeof tail === "string" ? text(o).endsWith(tail) : tail.test(text(o)), `${q.id}: ${o}`);
    }
    assert.equal(text(get("v-trans-verb:wp-shimaru-shimeru:b").pin!), "閉まります");
    assert.equal(inflect(pair("wp-nureru-nurasu").a, "te", teOf), "{濡|ぬ}れて");
    assert.equal(inflect(pair("wp-tsumaru-tsumeru").b, "te", teOf), "つめて");
  });

  test("câu trong ví dụ chia đúng bằng inflect (chung cách viết với trang)", () => {
    for (const p of file.pairs.filter((x) => x.kind === "transitivity"))
      for (const m of [p.a, p.b]) {
        const verb = /\[\[(.+)\]\]/.exec(m.example!.ruby)![1]!;
        const form = verb.endsWith("ます") ? "masu" : verb.endsWith("ました") ? "mashita" : "te";
        assert.equal(rubyForms(inflect(m, form, teOf)).reading, rubyForms(verb).reading, p.id);
      }
  });

  test("SAME_SENSE chỉ ghi từ có trong cặp", () => {
    const known = new Set(file.pairs.flatMap((p) => [p.a, p.b]).map((m) => m.dict_form?.word ?? m.word));
    assert.deepEqual(SAME_SENSE.flat().filter((w) => !known.has(w)), []);
  });
});
