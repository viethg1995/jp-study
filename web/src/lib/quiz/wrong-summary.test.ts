// Lối vào "Câu hay sai" ở trang chủ: gom câu sai theo trang quiz + link đúng bộ lọc.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { kanjiCharOfId, mostCommon, pickConjScope, pickKanjiLevel, summarizeWrong as summarize, vocabLevelOfId } from "./wrong-summary.ts";
import { emptyStore, type WrongStore } from "./wrong.ts";
import { vi } from "../../i18n/vi.ts";

const summarizeWrong = (st: Parameters<typeof summarize>[0]) => summarize(st, vi.wrongSections);

const store = (...ids: string[]): WrongStore => ({ ...emptyStore(), items: Object.fromEntries(ids.map((id) => [id, { w: 1, s: 0, t: 1 }])) });

describe("vocabLevelOfId", () => {
  test("Minna 1–25 = N5, 26–50 = N4, sách N3 = N3; câu điền từ theo ID câu ví dụ", () => {
    assert.equal(vocabLevelOfId("v-mean:mn-25-010"), "n5");
    assert.equal(vocabLevelOfId("v-read:mn-26-001"), "n4");
    assert.equal(vocabLevelOfId("v-cloze:mn-41-039-e1"), "n4");
    assert.equal(vocabLevelOfId("v-hv:n3-101"), "n3");
    assert.equal(vocabLevelOfId("v-mean:xx-1"), null);
  });
});

describe("summarizeWrong", () => {
  test("rỗng → không nhóm nào", () => {
    assert.deepEqual(summarizeWrong(emptyStore()), []);
  });

  test("từ vựng tách theo cấp, loai theo thứ tự trang (không theo thứ tự gặp)", () => {
    const g = summarizeWrong(store("v-cloze:mn-03-001-e1", "v-mean:mn-04-002", "v-read:mn-30-001", "v-mean:n3-005"));
    assert.deepEqual(g, [
      { label: "Từ vựng N5", href: "vocabulary/quiz/?cap=n5&loai=nghia,dien&on=sai", count: 2 },
      { label: "Từ vựng N4", href: "vocabulary/quiz/?cap=n4&loai=doc&on=sai", count: 1 },
      { label: "Từ vựng N3", href: "vocabulary/quiz/?cap=n3&loai=nghia&on=sai", count: 1 },
    ]);
  });

  test("Kanji (bỏ qua r-of cũ — loại câu đã gỡ), Bộ thủ, Chia thể, Đếm số, Số đếm — đúng trang và tham số", () => {
    const g = summarizeWrong(
      store("n-num:ten-10", "c-to:mn-05-001:te", "r-name:30", "r-of:k-問", "k-hv:k-学", "n-ctr:c-hon-3", "c-group:mn-05-001", "k-read:k-大:大学"),
    );
    assert.deepEqual(g, [
      { label: "Kanji", href: "kanji/quiz/?loai=hv,doc&on=sai", count: 2 },
      { label: "Bộ thủ", href: "kanji/bo-thu/quiz/?loai=ten&on=sai", count: 1 },
      { label: "Chia thể", href: "chia-the/quiz/?loai=chia,nhom&on=sai", count: 2 },
      { label: "Đếm số", href: "dem-so/quiz/?o=tat-ca&on=sai", count: 1 },
      { label: "Số đếm", href: "dem-so/quiz/?loai=so&on=sai", count: 1 },
    ]);
  });

  test("nghe phân biệt trọng âm → trang /vocabulary/trong-am/", () => {
    assert.deepEqual(summarizeWrong(store("v-pair:mn-07-011")), [{ label: "Nghe trọng âm", href: "vocabulary/trong-am/?on=sai", count: 1 }]);
  });

  test("cặp từ → trang /vocabulary/cap-tu/quiz/, không kèm cấp (trang mặc định mọi cấp)", () => {
    assert.deepEqual(summarizeWrong(store("v-trans-verb:wp-aku-akeru:b", "v-anto:wp-ii-warui:a")), [
      { label: "Cặp từ", href: "vocabulary/cap-tu/quiz/?loai=trai-nghia,dong-tu&on=sai", count: 2 },
    ]);
  });

  test("loại câu lạ / ID từ vựng không nhận ra → bỏ qua", () => {
    assert.deepEqual(summarizeWrong(store("x-foo:1", "v-mean:abc")), []);
  });
});

describe("bước 2.3a: trang tự chọn cấp / nhóm khi ?on=sai", () => {
  test("mostCommon: nhiều nhất thắng, hòa theo thứ tự, rỗng → null", () => {
    assert.equal(mostCommon(["b", "a", "b"], ["a", "b"]), "b");
    assert.equal(mostCommon(["b", "a"], ["a", "b"]), "a");
    assert.equal(mostCommon([], ["a"]), null);
  });
  test("chia thể: nhóm từ theo bảng tính từ, sách theo tiền tố ID; bỏ câu phần khác", () => {
    const adj = { "mn-08-011": "adj-i", "mn-08-003": "adj-na" } as const;
    assert.equal(pickConjScope(["c-to:mn-08-011:neg", "c-to:mn-08-011:past", "c-to:mn-14-003:te", "v-mean:mn-01-001"], adj), "adj-i|minna");
    assert.equal(pickConjScope(["c-group:n3-101", "c-to:n3-101:te"], adj), "verb|n3");
    assert.equal(pickConjScope(["k-hv:k-日"], adj), null);
  });
  test("Kanji: chữ của câu (cả k-read có từ ví dụ), cấp có nhiều câu sai nhất", () => {
    assert.equal(kanjiCharOfId("k-read:k-日:日本"), "日");
    assert.equal(kanjiCharOfId("k-hv:k-語"), "語");
    assert.equal(kanjiCharOfId("r-name:9"), null);
    const levels = { n5: "日月", n4: "語", n3: "藤" };
    assert.equal(pickKanjiLevel(["k-hv:k-語", "k-mean:k-語", "k-hv:k-日"], levels), "n4");
    assert.equal(pickKanjiLevel(["v-mean:mn-01-001"], levels), null);
  });
});
