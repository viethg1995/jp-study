// Token màu sáng / tối (plan/che-do-toi Q2, Q5): đọc thẳng src/styles/tokens.css.
//  1. Mọi token màu / bóng ở @theme phải được đặt lại trong khối html[data-theme="dark"] (trừ SAME_IN_BOTH).
//  2. Các cặp chữ / nền chính đạt tương phản WCAG ở CẢ HAI chế độ.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { contrastRatio, parseHex, relativeLuminance } from "../lib/contrast.ts";

const CSS = readFileSync(fileURLToPath(new URL("../styles/tokens.css", import.meta.url)), "utf-8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Token giống nhau ở hai chế độ — có lý do. */
const SAME_IN_BOTH = [
  /^--color-fun-/, // bảng màu "vui" chỉ dùng ở /sensei/, /moi-ca-phe/, /lien-he/ — các trang luôn sáng (D3)
  /^--color-(sun|moon)/, // hình mặt trời / mặt trăng của animation đổi giao diện (Q7): màu vật thể, không theo nền
  /^--color-curtain-/, // rèm của animation (Q7): màu nền của chế độ sắp chuyển sang, cố định
  /^--color-(sky|star|cloud|wave|fuji)(-|$)/, // khung cảnh trên rèm (Q7, phương án B): trời / sao / mây / sóng / núi Phú Sĩ, cố định
  /^--color-space(-|$)/, // game Phi thuyền chữ (plan/phi-thuyen-chu): không gian luôn tối, chữ sáng
  /^--color-pic-/, // hình gợi nhớ Kanji: tranh trên nền giấy luôn sáng, màu vật thể cố định
];

function block(selector: RegExp): string {
  const m = selector.exec(CSS);
  assert.ok(m, `không thấy khối ${selector}`);
  const start = CSS.indexOf("{", m.index) + 1;
  return CSS.slice(start, CSS.indexOf("}", start));
}
function decls(body: string): Map<string, string> {
  return new Map([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const primitives = decls(block(/^:root\s*\{/m));
const themeVars = new Map([...decls(block(/^@theme\s*\{/m)), ...decls(block(/^@theme static\s*\{/m))]);
const darkVars = decls(block(/^html\[data-theme="dark"\]\s*\{/m));

function resolve(name: string, mode: "light" | "dark"): string {
  let v = (mode === "dark" && darkVars.get(name)) || themeVars.get(name) || primitives.get(name);
  for (let i = 0; v?.startsWith("var("); i++) {
    assert.ok(i < 10, `vòng lặp var() ở ${name}`);
    const ref = /^var\((--[\w-]+)\)$/.exec(v)?.[1];
    assert.ok(ref, `không phân tích được "${v}" (${name})`);
    v = (mode === "dark" && darkVars.get(ref)) || themeVars.get(ref) || primitives.get(ref);
  }
  assert.ok(v, `${name} (${mode}) không có giá trị`);
  return v;
}
const color = (token: string, mode: "light" | "dark"): string => resolve(`--color-${token}`, mode);

test("mọi token màu / bóng có giá trị cho chế độ tối", () => {
  const need = [...themeVars.keys()].filter((k) => /^--(color|shadow)-/.test(k) && !SAME_IN_BOTH.some((r) => r.test(k)));
  const missing = need.filter((k) => !darkVars.has(k));
  assert.deepEqual(missing, [], "thêm vào khối html[data-theme=\"dark\"] trong tokens.css");
  for (const k of darkVars.keys()) assert.ok(themeVars.has(k), `${k} chỉ có ở khối dark, không có trong @theme`);
});

// [chữ, nền, ngưỡng]
const AA = 4.5;
const PAIRS: [string, string, number][] = [
  ...["canvas", "surface", "surface-sunken"].flatMap((bg): [string, string, number][] => [
    ["ink", bg, AA],
    ["ink-muted", bg, AA],
    ["ink-faint", bg, 3], // chỉ cho nhãn / chú thích phụ
    ["primary", bg, AA],
    ["danger", bg, AA],
    ["success", bg, AA],
    ["notice", bg, AA],
  ]),
  ["primary", "primary-soft", AA],
  ["ink", "primary-soft", AA],
  ["danger", "danger-soft", AA],
  ["notice", "notice-soft", AA],
  ["on-primary", "primary", AA],
  ["on-primary", "primary-strong", AA],
  ["on-ink", "ink", AA],
  ["brand", "surface", 3], // chấm logo — thành phần đồ họa
  // game Phi thuyền chữ: chữ trên khung / bảng điều khiển không gian
  ...["space", "space-panel", "space-raised"].flatMap((bg): [string, string, number][] => [
    ["space-ink", bg, AA],
    ["space-muted", bg, AA],
    ["space-glow", bg, AA],
    ["space-danger", bg, AA],
    ["space-good", bg, AA],
    ["space-gold", bg, AA],
  ]),
];

for (const mode of ["light", "dark"] as const) {
  test(`tương phản chữ / nền — ${mode}`, () => {
    const bad = PAIRS.map(([fg, bg, min]) => ({ fg, bg, min, r: contrastRatio(color(fg, mode), color(bg, mode)) }))
      .filter((p) => p.r < p.min)
      .map((p) => `${p.fg} trên ${p.bg}: ${p.r.toFixed(2)} < ${p.min}`);
    assert.deepEqual(bad, []);
  });

  test(`màu nét Kanji đọc rõ trên thẻ — ${mode}`, () => {
    const strokes = Array.from({ length: 8 }, (_, i) => color(`stroke-${i + 1}`, mode));
    for (const bg of ["surface", "surface-sunken"]) {
      strokes.forEach((s, i) => {
        const r = contrastRatio(s, color(bg, mode));
        assert.ok(r >= (mode === "light" && bg === "surface-sunken" ? 4 : AA), `stroke-${i + 1} trên ${bg}: ${r.toFixed(2)}`);
      });
    }
    // hai nét kề nhau không trùng màu
    strokes.forEach((s, i) => assert.notEqual(s.toLowerCase(), strokes[(i + 1) % 8].toLowerCase(), `stroke-${i + 1} = stroke-${i + 2}`));
  });
}

test("chế độ tối thật sự tối: nền tối, chữ sáng", () => {
  for (const bg of ["canvas", "surface", "surface-sunken"]) assert.ok(relativeLuminance(color(bg, "dark")) < 0.05, bg);
  assert.ok(relativeLuminance(color("ink", "dark")) > 0.7);
});

test("contrastRatio: đen / trắng = 21, trùng màu = 1, #rgb", () => {
  assert.equal(Math.round(contrastRatio("#000000", "#ffffff")), 21);
  assert.equal(contrastRatio("#123456", "#123456"), 1);
  assert.deepEqual(parseHex("#fff"), [255, 255, 255]);
  assert.throws(() => parseHex("rgb(0 0 0)"));
});
