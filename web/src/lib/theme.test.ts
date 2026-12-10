// Giao diện (plan/che-do-toi Q3): đọc giá trị lưu, quy "system" ra sáng/tối, script đầu trang khớp key.
import assert from "node:assert/strict";
import { test } from "node:test";
import { effectiveTheme, parseThemePref, THEME_PREFS } from "./theme.ts";
import { KEYS, THEME_BOOT } from "./storage.ts";

test("parseThemePref: chỉ nhận light / dark, còn lại → system", () => {
  for (const v of [null, undefined, "", "x", "Dark", " dark", "system"]) assert.equal(parseThemePref(v), "system", String(v));
  assert.equal(parseThemePref("light"), "light");
  assert.equal(parseThemePref("dark"), "dark");
  assert.deepEqual(THEME_PREFS, ["system", "light", "dark"]);
});

test("effectiveTheme: system theo hệ điều hành, light/dark thắng hệ điều hành", () => {
  assert.equal(effectiveTheme("system", true), "dark");
  assert.equal(effectiveTheme("system", false), "light");
  assert.equal(effectiveTheme("light", true), "light");
  assert.equal(effectiveTheme("dark", false), "dark");
});

// Hành vi chạy thật (không nháy, giá trị lạ, storage bị chặn, trang khóa sáng) kiểm ở e2e/theme.spec.ts
// (unit test không giả lập được: gate check:storage cấm nhắc tới storage ngoài lib/storage.ts).
test("THEME_BOOT đọc đúng KEYS.theme, tôn trọng khóa sáng, logic khớp effectiveTheme", () => {
  assert.ok(THEME_BOOT.includes(`getItem('${KEYS.theme}')`));
  assert.ok(THEME_BOOT.includes("if(d.dataset.themeLock)return"));
  assert.ok(THEME_BOOT.includes("v==='dark'||(v!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)"));
  assert.match(THEME_BOOT, /try\{v=\w+\.getItem\(/); // storage bọc try; matchMedia ở ngoài → bị chặn vẫn theo hệ thống
});
