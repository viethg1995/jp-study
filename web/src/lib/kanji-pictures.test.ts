import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { picturesFor } from "./kanji-pictures.ts";
import type { KanjiComponent, KanjiPicture } from "./schemas.ts";

const pic = (char: string): KanjiPicture => ({ char, label_vi: char, body: "<g></g>", scene: false, source: "ai-draft" });
const pics = new Map(["人", "木", "月", "日"].map((c) => [c, pic(c)]));
const comp = (char: string, original: string | null = null): KanjiComponent => ({
  char, original, strokes: [1, 2], name_vi: null, meaning_vi: null, name_source: null,
});

describe("picturesFor", () => {
  test("chữ có hình riêng → own, không ghép", () => {
    const r = picturesFor("日", [comp("人")], pics);
    assert.equal(r.own?.char, "日");
    assert.deepEqual(r.parts, []);
  });
  test("chữ ghép: biến thể tra theo dạng gốc (亻 → 人), đúng thứ tự", () => {
    assert.deepEqual(picturesFor("休", [comp("亻", "人"), comp("木")], pics).parts.map((p) => [p.picture.char, p.index]), [["人", 0], ["木", 1]]);
  });
  test("thiếu hình một thành phần → không hiện hình ghép", () => {
    assert.deepEqual(picturesFor("校", [comp("木"), comp("交")], pics).parts, []);
  });
  test("thành phần 1 nét không cần hình, vẫn giữ đúng vị trí", () => {
    const parts = picturesFor("X", [{ ...comp("丶"), strokes: [1] }, comp("木")], pics).parts;
    assert.deepEqual(parts.map((p) => [p.picture.char, p.index]), [["木", 1]]);
  });
  test("cảnh minh họa: dùng cho chính chữ, không dùng làm hình thành phần", () => {
    const withScene = new Map([...pics, ["五", { ...pic("五"), scene: true }]]);
    assert.equal(picturesFor("五", [], withScene).own?.char, "五");
    assert.deepEqual(picturesFor("X", [comp("五"), comp("日")], withScene).parts, []);
  });
  test("月 gốc 肉 không lấy hình mặt trăng", () => {
    assert.deepEqual(picturesFor("X", [comp("月", "肉"), comp("日")], pics).parts, []);
  });
});
