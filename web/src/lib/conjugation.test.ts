// Tiêu đề + meta description trang chia của từng từ (chạy trên toàn bộ data/conjugation.json).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConjugation } from "../test/data.ts";
import { GROUP_OF_KIND, entryDescription, entryTitle } from "./conjugation.ts";

const { entries } = loadConjugation();

test("tính từ và danh từ không nhắc tới thể của động từ", () => {
  for (const e of entries.filter((x) => GROUP_OF_KIND[x.kind] !== "verb")) {
    assert.doesNotMatch(entryDescription(e), /thể (ます|ない|từ điển|た)/, e.vocab_id);
  }
});

test("description nêu kết quả chia thật, không quá 160 ký tự, không còn cú pháp ruby", () => {
  const omoi = entries.find((e) => e.vocab_id === "mn-12-012");
  assert.ok(omoi);
  assert.equal(entryTitle(omoi), "Cách chia 重い (nặng) · Tính từ い");
  assert.match(entryDescription(omoi), /phủ định 重くない, quá khứ 重かった/);
  for (const e of entries) {
    const d = entryDescription(e);
    assert.ok(d.length <= 160, `${e.vocab_id}: ${d.length}`);
    assert.doesNotMatch(d + entryTitle(e), /[{}|]|undefined|: \./, e.vocab_id);
  }
});
