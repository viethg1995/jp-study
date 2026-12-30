// Cặp từ (plan/cap-tu Q3) trên dữ liệu thật: mọi cặp hiện được, mọi tổ hợp lọc có cặp, file audio đọc đúng chữ.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadVocab, loadWordPairs } from "../test/data.ts";
import { audioManifest } from "./schemas.ts";
import { vi } from "../i18n/vi.ts";
import { groupPairs, LESSON_GROUP_MAX, memberAudio, memberCard, PAIR_ENDINGS, PAIR_KINDS, pairLines, splitByLesson } from "./word-pairs.ts";

const file = loadWordPairs();
const vocab = loadVocab();
const n3Lesson = new Map(vocab.filter((e) => e.book === "n3").map((e) => [e.id, e.lesson] as const));
const kanaOf = new Map(vocab.map((e) => [e.id, e.kana] as const));
const manifest = audioManifest.parse(JSON.parse(readFileSync(fileURLToPath(new URL("../../../data/audio/manifest.json", import.meta.url)), "utf-8")));
const files = new Set(manifest.items.map((i) => i.id));
const members = file.pairs.flatMap((p) => [p.a, p.b]);

describe("link cặp trên thẻ từ", () => {
  const lines = pairLines(file, vi.pairs.otherSide);
  const links = (id: string) => (lines.get(id) ?? []).flatMap((l) => l.links.map((k) => ({ label: l.label, ...k })));

  test("hai chiều: mọi mục của vế này (kể cả also) có đúng một link tới cặp, nhãn và chữ là của vế kia", () => {
    const known = new Set(vocab.map((e) => e.id));
    let expected = 0;
    for (const p of file.pairs) {
      for (const [me, other, trans] of [[p.a, p.b, "Tha động từ"], [p.b, p.a, "Tự động từ"]] as const) {
        const label = { transitivity: trans, antonym: "Trái nghĩa", counterpart: "Đi cặp với" }[p.kind];
        for (const id of [me.vocab_id, ...me.also]) {
          assert.ok(known.has(id), `${p.id}: ${id}`);
          const hit = links(id).filter((l) => l.href === `vocabulary/cap-tu/#${p.id}`);
          assert.deepEqual(hit.map((l) => [l.label, l.word]), [[label, other.dict_form?.word ?? other.word]], `${p.id} ${id}`);
          expected++;
        }
      }
    }
    assert.equal([...lines.keys()].reduce((n, id) => n + links(id).length, 0), expected);
  });

  test("một từ nhiều cặp: gộp theo nhãn, mỗi nhãn một dòng", () => {
    assert.deepEqual(lines.get("mn-08-017")!.map((l) => [l.label, l.links.map((k) => k.word)]), [["Trái nghĩa", ["寒い", "冷たい"]]]);
    assert.deepEqual(lines.get("mn-14-004")!.map((l) => [l.label, l.links.map((k) => k.word)]), [["Trái nghĩa", ["開ける"]], ["Tự động từ", ["閉まる"]]]);
    assert.equal(lines.get("n3-002"), undefined); // 目上: không có 目下 trong từ vựng
  });
});

describe("cặp từ", () => {
  test("mỗi cặp nằm đúng một nhóm cùng loại", () => {
    const groups = groupPairs(file);
    assert.equal(groups.reduce((n, g) => n + g.pairs.length, 0), file.pairs.length);
    for (const g of groups) for (const p of g.pairs) assert.equal(p.kind, g.kind, p.id);
  });

  test("tự / tha tách theo bài: đủ cặp, đúng thứ tự, mỗi nhóm một cấp, nhóm gộp không quá dài, id không trùng", () => {
    const groups = splitByLesson(groupPairs(file), vi.pairs);
    const ids = (gs: { pairs: { id: string }[] }[]): string[] => gs.flatMap((g) => g.pairs.map((p) => p.id));
    assert.deepEqual(ids(groups), ids(groupPairs(file)));
    assert.equal(new Set(groups.map((g) => g.id)).size, groups.length);
    const trans = groups.filter((g) => g.kind === "transitivity");
    assert.ok(trans.length > 1);
    const seen = new Set<string>();
    for (const g of trans) {
      const level = g.pairs[0]!.level;
      assert.ok(g.pairs.every((p) => p.level === level), g.id);
      const lessons = new Set(g.pairs.map((p) => p.lesson));
      assert.ok(lessons.size === 1 || g.pairs.length <= LESSON_GROUP_MAX, g.id);
      assert.equal(g.short === undefined, !seen.has(level), g.id); // nhóm đầu của cấp ghi đủ "N4 bài …"
      if (g.short !== undefined) assert.match(g.short, /^Bài \d+(–\d+)?$/, g.id); // số trơn không rõ là bài
      seen.add(level);
    }
  });

  test("kiểu đuôi: mọi cặp tự / tha có, loại khác không; nhãn phủ đủ và cặp mẫu đúng kiểu; đuôi す chỉ ở vế tha động từ", () => {
    const trans = file.pairs.filter((p) => p.kind === "transitivity");
    for (const p of file.pairs) assert.equal(p.ending !== null, p.kind === "transitivity", p.id);
    assert.deepEqual(new Set(trans.map((p) => p.ending)), new Set(PAIR_ENDINGS.map((e) => e.id)));
    for (const e of PAIR_ENDINGS.filter((x) => x.sample)) {
      assert.ok(trans.some((p) => p.ending === e.id && `${p.a.dict_form!.word} – ${p.b.dict_form!.word}` === e.sample), e.id);
    }
    // Câu mẹo trên trang: "đuôi す luôn là tha động từ"
    for (const p of trans) assert.ok(!p.a.dict_form!.kana.endsWith("す"), p.id);
  });

  test("mọi câu tự / tha có file đọc", () => {
    for (const p of file.pairs) for (const [s, m] of [["a", p.a], ["b", p.b]] as const) if (m.example) assert.ok(files.has(`${p.id}-${s}`), `${p.id}-${s}`);
  });

  test("tổ hợp loại × cấp nào cũng có cặp → bộ lọc không ra trang trống", () => {
    for (const k of PAIR_KINDS) for (const l of ["n5", "n4", "n3"]) assert.ok(file.pairs.some((p) => p.kind === k && p.level === l), `${k} ${l}`);
  });

  test("link thẻ từ trỏ đúng bài của từ", () => {
    const lessonOf = new Map(vocab.map((e) => [e.id, e.lesson] as const));
    for (const m of members) {
      const { href, label } = memberCard(m, n3Lesson, vi.pairs);
      const lesson = lessonOf.get(m.vocab_id)!;
      const n3 = m.vocab_id.startsWith("n3-");
      assert.equal(href, `vocabulary/${n3 ? "n3/" : ""}${lesson}/#${m.vocab_id}`);
      assert.equal(label, `${n3 ? "N3 bài" : "Bài"} ${lesson}`);
    }
    assert.throws(() => memberCard({ vocab_id: "n3-999" }, n3Lesson, vi.pairs));
  });

  test("audio đọc đúng chữ đang hiện; chỉ mục gộp nhiều từ phải dùng Web Speech", () => {
    const speech: string[] = [];
    for (const m of members) {
      const a = memberAudio(m, kanaOf, (id) => files.has(id));
      if (a.id) assert.equal(kanaOf.get(a.id), a.dict ? m.dict_form!.kana : m.kana, m.vocab_id);
      else speech.push(m.word);
    }
    assert.deepEqual([...new Set(speech)].sort(), ["おじいさん", "おばあさん", "夫", "妻"].sort());
  });

  test("từ N3 ghi thể từ điển → nút nghe đi với thể từ điển", () => {
    const m = file.pairs.find((p) => p.id === "wp-ugoku-ugokasu")!.b;
    assert.deepEqual(memberAudio(m, kanaOf, () => true), { id: "n3-147", say: "うごかす", dict: true });
  });
});
