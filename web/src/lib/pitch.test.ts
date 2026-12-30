import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { vi } from "../i18n/vi.ts";
import { describePitch, headParts, isHigh, optionHtml, pitchHtml, pitchOption, pitchType, splitMoras } from "./pitch.ts";

const shape = (kana: string, a: number): string => {
  const n = splitMoras(kana).length;
  return Array.from({ length: n + 1 }, (_, i) => (isHigh(i, a) ? "H" : "L")).join("");
};

describe("pitch", () => {
  test("tách mora", () => {
    assert.deepEqual(splitMoras("きょう"), ["きょ", "う"]);
    assert.equal(splitMoras("がっこう").length, 4);
    assert.equal(splitMoras("コーヒー").length, 4);
    assert.equal(splitMoras("パーティー").length, 4);
  });
  test("cao / thấp, ký tự cuối là trợ từ", () => {
    assert.equal(shape("はな", 2), "LHL"); // 花
    assert.equal(shape("はな", 0), "LHH"); // 鼻
    assert.equal(shape("はし", 1), "HLL"); // 箸
    assert.equal(shape("はし", 2), "LHL"); // 橋
    assert.equal(shape("きょう", 1), "HLL");
    assert.equal(shape("コーヒー", 3), "LHHLL");
    assert.equal(shape("たべます", 3), "LHHLL");
    assert.equal(shape("ひ", 1), "HL");
    assert.equal(shape("ひ", 0), "LH");
  });
  test("tên kiểu", () => {
    assert.deepEqual([pitchType(2, 0), pitchType(2, 1), pitchType(2, 2), pitchType(4, 3)], ["平板", "頭高", "尾高", "中高"]);
    assert.match(describePitch("はな", 2, vi.pitch), /尾高: hạ giọng sau mora thứ 2/);
  });
  test("HTML: chữ chỉ là kana, số và が nằm ở data-*", () => {
    const h = pitchHtml("はな", [2, 0], true, vi.pitch);
    assert.equal(h.replace(/<[^>]+>/g, ""), "はな");
    assert.match(h, /data-n="\[2\]\[0\]"/);
    assert.match(h, /class="pm hi drop">な/);
    assert.match(h, /class="pg" data-g="が"/);
    assert.match(pitchHtml("はな", [0], true, vi.pitch), /class="pg hi"/);
  });
  test("đoạn tiêu đề", () => {
    assert.deepEqual(headParts("この～", [{ kana: "この", accents: [0] }]).map((p) => p.text), ["この", "～"]);
    assert.deepEqual(
      headParts("おっと/しゅじん", [{ kana: "おっと", accents: [0] }, { kana: "しゅじん", accents: [1] }]).map((p) => p.text),
      ["おっと", "/", "しゅじん"],
    );
    assert.deepEqual(headParts("もう すこし", [{ kana: "もうすこし", accents: [4] }]), [{ text: "もうすこし", accents: [4] }]);
    assert.deepEqual(headParts("CD", []), [{ text: "CD", accents: null }]);
  });
  test("lựa chọn quiz vẽ được, chữ khác → null", () => {
    assert.equal(pitchOption("はな", 2, true), "はな（が） [2]");
    assert.equal(optionHtml("はな（が） [2]", vi.pitch), pitchHtml("はな", [2], true, vi.pitch));
    assert.equal(optionHtml("hút [thuốc lá]", vi.pitch), null);
  });
});
