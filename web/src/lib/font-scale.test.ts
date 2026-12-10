// Cỡ chữ (plan/co-chu): đọc giá trị lưu + script đầu trang khớp key.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FONT_SCALES, parseFontScale } from "./font-scale.ts";
import { FONT_SCALE_BOOT, KEYS } from "./storage.ts";

test("parseFontScale: chỉ nhận m / l, còn lại → s", () => {
  for (const v of [null, undefined, "", "x", "S", "M", "L", " m", "s"]) assert.equal(parseFontScale(v), "s", String(v));
  assert.equal(parseFontScale("m"), "m");
  assert.equal(parseFontScale("l"), "l");
  assert.deepEqual(FONT_SCALES, ["s", "m", "l"]);
});

// Hành vi chạy thật (gắn data-fs trước khi vẽ, giá trị lạ, storage bị chặn) kiểm ở e2e/font-scale.spec.ts.
test("FONT_SCALE_BOOT đọc đúng KEYS.fontScale, chỉ gắn m / l, bọc try/catch", () => {
  assert.ok(FONT_SCALE_BOOT.includes(`getItem('${KEYS.fontScale}')`));
  assert.ok(FONT_SCALE_BOOT.includes("v==='m'||v==='l'"));
  assert.match(FONT_SCALE_BOOT, /^try\{.*\}catch\(e\)\{\}$/);
});
