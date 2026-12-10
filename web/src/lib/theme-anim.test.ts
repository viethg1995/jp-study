// Animation đổi giao diện (plan/che-do-toi Q7): vòng cung + rèm (hàm thuần).
// Hành vi trên trình duyệt (lớp phủ, khóa tương tác, rèm khớp hình) kiểm ở e2e/theme.spec.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { arcFrames, cloudField, curtainFrames, curtainScene, fujiLayout, orbSize, starField, THEME_ANIM_MS, THEME_REVEAL_MS } from "./theme-anim.ts";

for (const [vw, vh] of [
  [375, 800],
  [1366, 900],
]) {
  const size = orbSize(vw);
  for (const kind of ["sun", "moon"] as const) {
    test(`arcFrames ${kind} ${vw}×${vh}: đúng chiều, xuất phát / kết thúc ngoài màn hình, cung vồng lên`, () => {
      const f = arcFrames(kind, vw, vh, size);
      const first = f[0];
      const last = f[f.length - 1];
      assert.equal(first.offset, 0);
      assert.equal(last.offset, 1);
      if (kind === "sun") {
        assert.ok(first.x >= vw, "mặt trời xuất phát ngoài mép phải");
        assert.ok(last.x + size <= 0, "mặt trời kết thúc ngoài mép trái");
      } else {
        assert.ok(first.x + size <= 0, "mặt trăng xuất phát ngoài mép trái");
        assert.ok(last.x >= vw, "mặt trăng kết thúc ngoài mép phải");
      }
      // tâm hình đi một chiều (không lùi)
      for (let i = 1; i < f.length; i++) {
        const d = f[i].cx - f[i - 1].cx;
        assert.ok(kind === "sun" ? d <= 0 : d >= 0, `lùi ở bước ${i}`);
      }
      // mép vùng màu: mặt trời ở tâm; mặt trăng ở mép trước → trăng luôn nằm trên phần tối
      for (const p of f) assert.equal(p.edge, kind === "sun" ? p.cx : p.x + size);
      // đỉnh cung ở giữa, cao hơn (y nhỏ hơn) hai đầu, nằm trong màn hình
      const top = Math.min(...f.map((p) => p.y));
      const mid = f[Math.floor(f.length / 2)];
      assert.equal(mid.y, top);
      assert.ok(top < first.y && top < last.y);
      assert.ok(top >= 0);
      assert.equal(first.y, last.y);
    });
  }
}

test("orbSize: clamp(64, 12vw, 128)", () => {
  assert.equal(orbSize(320), 64);
  assert.equal(orbSize(800), 96);
  assert.equal(orbSize(1920), 128);
});

test("THEME_ANIM_MS = 2000 (user yêu cầu ~2s), rèm mờ đi ngắn", () => {
  assert.equal(THEME_ANIM_MS, 2000);
  assert.ok(THEME_REVEAL_MS > 0 && THEME_REVEAL_MS <= 500);
});

// Rèm: [tx, tx + width]; phần đặc / mép mềm theo curtainFrames
for (const [vw, vh] of [
  [375, 800],
  [1366, 900],
  [1910, 1040],
]) {
  const size = orbSize(vw);
  for (const kind of ["sun", "moon"] as const) {
    test(`curtainFrames ${kind} ${vw}px: ngoài màn hình lúc đầu, phủ kín lúc cuối, luôn bám hình`, () => {
      const frames = arcFrames(kind, vw, vh, size);
      const { width, soft, tx } = curtainFrames(kind, frames, vw, size);
      // phần đặc của rèm: moon [tx, tx + width − soft]; sun [tx + soft, tx + width]
      const solid = (t: number): [number, number] => (kind === "moon" ? [t, t + width - soft] : [t + soft, t + width]);
      const first = tx[0];
      const last = tx[tx.length - 1];
      // lúc đầu: cả rèm (kể cả mép mềm) nằm ngoài màn hình
      assert.ok(kind === "moon" ? first + width <= 0 : first >= vw, "rèm lọt vào màn hình lúc bắt đầu");
      // lúc cuối: phần đặc phủ kín [0, vw]
      const [a, b] = solid(last);
      assert.ok(a <= 0 && b >= vw, `rèm chưa phủ kín lúc kết thúc: [${a}, ${b}]`);
      // mọi lúc: điểm bám của hình nằm đúng mép rèm (moon: mép phải của rèm; sun: mép trái)
      frames.forEach((f, i) => {
        const lead = kind === "moon" ? tx[i] + width : tx[i];
        assert.ok(Math.abs(lead - f.edge) < 1e-9, `lệch ở bước ${i}`);
      });
    });
  }
}

test("starField: cố định theo hạt giống, sao nằm nửa trên trời, đủ 3 nhóm", () => {
  const a = starField();
  assert.deepEqual(a, starField()); // lần nào cũng giống nhau
  assert.equal(a.length, 40);
  for (const st of a) {
    assert.ok(st.x >= 0 && st.x <= 100, `x ${st.x}`);
    assert.ok(st.y >= 3 && st.y <= 58, `y ${st.y}`);
    assert.ok([1.5, 2, 3].includes(st.r));
  }
  for (const g of [0, 1, 2]) assert.ok(a.filter((st) => st.group === g).length >= 10, `nhóm ${g} quá ít`);
  assert.notDeepEqual(starField(40, 8), a); // hạt giống khác → khung cảnh khác
});

test("cloudField: mây trong vùng trời, chia đều theo bề rộng, cỡ 0,7–1,3", () => {
  const c = cloudField();
  assert.deepEqual(c, cloudField());
  assert.equal(c.length, 6);
  c.forEach((cl, i) => {
    assert.ok(cl.y >= 8 && cl.y <= 42, `y ${cl.y}`);
    assert.ok(cl.s >= 0.7 && cl.s <= 1.3, `s ${cl.s}`);
    if (i > 0) assert.ok(cl.x > c[i - 1].x, "mây không theo thứ tự trái → phải");
  });
  assert.ok(c[c.length - 1].x <= 88);
});

test("curtainScene: đêm có sao (3 nhóm) + sóng + quầng sáng; ngày có mây + sóng + quầng sáng", () => {
  const night = curtainScene("moon");
  assert.equal(night.match(/class="theme-star"/g)?.length, 40);
  assert.ok(night.includes("theme-stars-a") && night.includes("theme-stars-b"));
  assert.ok(night.includes("theme-waves") && night.includes("theme-edge-glow") && night.includes("theme-fuji"));
  assert.ok(!night.includes("theme-cloud"));
  const day = curtainScene("sun");
  assert.equal(day.match(/class="theme-cloud"/g)?.length, 6);
  assert.ok(day.includes("theme-waves") && day.includes("theme-edge-glow") && day.includes("theme-fuji"));
  // núi nằm sau sóng (vẽ trước trong HTML)
  assert.ok(day.indexOf("theme-fuji") < day.indexOf("theme-waves"));
  assert.ok(!day.includes("theme-star"));
});

// Núi Phú Sĩ: giữa màn hình lúc rèm phủ kín, cỡ vừa phải, hình (mặt trời / mặt trăng) không bao giờ chạm núi
for (const [vw, vh] of [
  [375, 800],
  [375, 560],
  [800, 360], // điện thoại xoay ngang
  [1366, 900],
  [1910, 1040],
]) {
  const size = orbSize(vw);
  for (const kind of ["sun", "moon"] as const) {
    test(`fujiLayout ${kind} ${vw}×${vh}: giữa màn hình, cao ≤ 38%, rộng ≤ 1,7 vw, hình không chạm núi`, () => {
      const frames = arcFrames(kind, vw, vh, size);
      const { tx } = curtainFrames(kind, frames, vw, size);
      const f = fujiLayout(kind, vw, vh, size);
      assert.ok(f.height <= vh * 0.38 + 1, `cao ${f.height}`);
      assert.ok(f.width <= vw * 1.7 + 3, `rộng ${f.width}`);
      if (vh >= 560) assert.ok(f.height >= vh * 0.25, `núi quá thấp: ${f.height}`); // màn dọc: núi đủ lớn, không chìm sau sóng
      // lúc rèm phủ kín: tâm núi ≈ giữa màn hình
      const endLeft = tx[tx.length - 1] + f.left;
      assert.ok(Math.abs(endLeft + f.width / 2 - vw / 2) <= 1, `lệch tâm ${endLeft + f.width / 2 - vw / 2}`);
      // mọi bước: hình và núi không chồng nhau (theo chiều ngang, hoặc hình ở hẳn phía trên đỉnh núi)
      const top = vh - f.height;
      frames.forEach((fr, i) => {
        const a = tx[i] + f.left;
        const overlapX = fr.x < a + f.width && fr.x + size > a;
        assert.ok(!overlapX || fr.y + size <= top, `chạm núi ở bước ${i}`);
      });
    });
  }
}
