import { test } from "node:test";
import assert from "node:assert/strict";
import { kunReadings } from "./kanji.ts";

test("kunReadings: gộp cách cắt okurigana trùng, '-' → '～'", () => {
  assert.deepEqual(
    kunReadings(["か.わる", "かわ.る", "かわ.り", "か.わり", "-がわ.り", "-が.わり", "か.える", "よ", "しろ"]),
    ["か(わる)", "か(わり)", "～が(わり)", "か(える)", "よ", "しろ"],
  );
  assert.deepEqual(kunReadings(["たか.い", "たか", "-だか", "たか.まる"]), ["たか(い)", "たか", "～だか", "たか(まる)"]);
  assert.deepEqual(kunReadings(["うえ", "かみ-"]), ["うえ", "かみ～"]);
});

test("kanjiDeckPages: mỗi bài trên trang cấp có đúng một trang flashcard, cùng danh sách chữ", async () => {
  const { loadKanjiSource } = await import("../test/data.ts");
  const { kanjiDeckPages, levelGroups, deckExamples } = await import("./kanji.ts");
  const src = loadKanjiSource();
  const all = [...src.kanji];
  const n3 = new Map(src.n3VocabLesson);
  const pages = kanjiDeckPages(all, n3);
  const keys = pages.map((p) => `${p.level}/${p.slug}`);
  assert.equal(new Set(keys).size, keys.length, "trùng URL");
  for (const level of ["n5", "n4", "n3"] as const) {
    const { book, vocab } = levelGroups(all, n3, level);
    for (const [view, g] of [["gt", book], ["tv", vocab]] as const) {
      for (const l of g?.lessons ?? []) {
        const p = pages.find((x) => x.level === level && x.slug === `${view}-${l.lesson}`);
        assert.ok(p, `${level}/${view}-${l.lesson}`);
        assert.deepEqual(p.items.map((k) => k.char), l.items.map((k) => k.char));
      }
    }
  }
  for (const p of pages) {
    assert.ok(p.items.length > 0, p.slug);
    assert.equal(new Set(p.items.map((k) => k.char)).size, p.items.length, `${p.level}/${p.slug} trùng chữ`);
    for (const s of [p.prev, p.next]) if (s) assert.ok(keys.includes(`${p.level}/${s}`), `${p.slug} → ${s}`);
  }
  // Ví dụ: ≤ 3, đều có nghĩa, từ giáo trình đứng trước
  for (const k of all) {
    const ex = deckExamples(k);
    assert.ok(ex.length <= 3);
    const firstJm = ex.findIndex((x) => x.vocab_id === null);
    if (firstJm >= 0) assert.ok(ex.slice(firstJm).every((x) => x.vocab_id === null), k.char);
  }
});

test("deckExampleGroups: ≤ 8 từ, nhóm On → Kun → đặc biệt, mỗi nhóm có trước tối đa 2, từ giáo trình trước", async () => {
  const { loadKanjiSource } = await import("../test/data.ts");
  const { deckExampleGroups, deckExamples, shortMeaning } = await import("./kanji.ts");
  for (const k of loadKanjiSource().kanji) {
    const gs = deckExampleGroups(k);
    const items = gs.flatMap((g) => g.items);
    const all = deckExamples(k, Number.POSITIVE_INFINITY);
    assert.equal(items.length, Math.min(8, all.length), k.char);
    assert.equal(new Set(items).size, items.length, `${k.char} trùng ví dụ`);
    const order = ["on", "kun", "other"];
    assert.deepEqual(gs.map((g) => g.type), order.filter((t) => gs.some((g) => g.type === t)), k.char);
    for (const g of gs) {
      assert.ok(g.items.every((x) => (x.reading_type ?? "other") === g.type), `${k.char} ${g.type}`);
      // nhóm có ≥ 2 ứng viên thì được ít nhất 2 chỗ (khi chưa đầy vì nhóm trước)
      const avail = all.filter((x) => (x.reading_type ?? "other") === g.type).length;
      if (all.length >= 6) assert.ok(g.items.length >= Math.min(2, avail), `${k.char} ${g.type}`);
      const firstJm = g.items.findIndex((x) => x.vocab_id === null);
      if (firstJm >= 0) assert.ok(g.items.slice(firstJm).every((x) => x.vocab_id === null), `${k.char} ${g.type} thứ tự`);
    }
  }
  assert.deepEqual(shortMeaning("Dài ra / Kéo dài"), { text: "Dài ra", full: "Dài ra / Kéo dài" });
  assert.deepEqual(shortMeaning("vị trí"), { text: "vị trí", full: null });
});
