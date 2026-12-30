import { test } from "node:test";
import assert from "node:assert/strict";
import { checkStroke, pathToPolyline, polylineLength, refStrokes, resample, writingPrompt, type Point } from "./writing.ts";

// Nét "vẽ tay" giả từ nét chuẩn: lệch một chút + rung nhẹ (xác định, không random)
const wobble = (pts: readonly Point[], dx = 2.5, dy = -2): Point[] =>
  pts.map(([x, y], k) => [x + dx + Math.sin(k) * 1.5, y + dy + Math.cos(k * 1.3) * 1.5] as const);

test("pathToPolyline: path tuyệt đối / tương đối / S", () => {
  assert.deepEqual(pathToPolyline("M10,10L20,10l0,5"), [[10, 10], [20, 10], [20, 15]]);
  const c = pathToPolyline("M0,0c10,0,20,0,30,0s20,0,30,0");
  assert.deepEqual(c[c.length - 1], [60, 0]);
  assert.equal(c.length, 1 + 12 * 2);
  assert.ok(c.every(([, y]) => Math.abs(y) < 1e-9));
});

test("resample: số điểm cố định, giữ đầu / cuối, cách đều", () => {
  const r = resample([[0, 0], [10, 0], [10, 10]], 5);
  assert.equal(r.length, 5);
  assert.deepEqual(r[0], [0, 0]);
  assert.deepEqual(r[4], [10, 10]);
  assert.deepEqual(r[2], [10, 0]);
  assert.equal(resample([[3, 3]], 4).length, 4);
});

test("dữ liệu thật: mọi nét parse được, nằm trong khung, tự khớp chính nó (kể cả lệch tay)", async () => {
  const { loadStrokes } = await import("../test/data.ts");
  let n = 0;
  for (const k of loadStrokes()) {
    const ds = k.strokes.map((s) => s.d);
    const refs = refStrokes(ds);
    ds.forEach((d, i) => {
      const poly = pathToPolyline(d);
      assert.ok(poly.length >= 2, `${k.char} nét ${i + 1}: quá ít điểm`);
      assert.ok(poly.every(([x, y]) => x > -5 && x < 114 && y > -5 && y < 114), `${k.char} nét ${i + 1}: ra ngoài khung`);
      assert.equal(checkStroke(poly, refs, i), "ok", `${k.char} nét ${i + 1}: chính nó`);
      assert.equal(checkStroke(wobble(poly), refs, i), "ok", `${k.char} nét ${i + 1}: lệch tay`);
      n++;
    });
  }
  assert.ok(n > 10_000);
});

test("dữ liệu thật: nét dài vẽ ngược chiều không được tính đúng", async () => {
  const { loadStrokes } = await import("../test/data.ts");
  let reversed = 0;
  let total = 0;
  for (const k of loadStrokes()) {
    const refs = refStrokes(k.strokes.map((s) => s.d));
    k.strokes.forEach((s, i) => {
      const poly = pathToPolyline(s.d);
      const a = poly[0]!;
      const b = poly[poly.length - 1]!;
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 20) return;
      total++;
      const v = checkStroke([...poly].reverse(), refs, i);
      assert.notEqual(v, "ok", `${k.char} nét ${i + 1} ngược chiều`);
      if (v === "reversed") reversed++;
    });
  }
  assert.ok(reversed / total > 0.95, `chỉ ${reversed}/${total} nét báo "ngược chiều"`);
});

test("三 / 十 / 口: sai thứ tự, sai chỗ, chạm", async () => {
  const { loadStrokes } = await import("../test/data.ts");
  const by = new Map(loadStrokes().map((k) => [k.char, k.strokes.map((s) => s.d)]));
  for (const ch of ["三", "十"]) {
    const ds = by.get(ch)!;
    const refs = refStrokes(ds);
    // Vẽ nét cuối khi đang chờ nét 1 → sai thứ tự
    assert.equal(checkStroke(pathToPolyline(ds[ds.length - 1]!), refs, 0), "order", ch);
  }
  const ds = by.get("口")!;
  const refs = refStrokes(ds);
  // Đoạn thẳng ở góc khác hẳn
  assert.equal(checkStroke([[90, 100], [100, 60]], refs, 0), "wrong");
  // Chạm một điểm
  assert.equal(checkStroke([[30, 30]], refs, 0), "short");
  assert.equal(checkStroke([[30, 30], [31, 30.5]], refs, 0), "short");
  // Nét 1 của 口 là nét dọc trái: dịch sang phải 30 đơn vị → không khớp
  const moved = pathToPolyline(ds[0]!).map(([x, y]) => [x + 30, y] as const);
  assert.notEqual(checkStroke(moved, refs, 0), "ok");
  assert.ok(polylineLength(pathToPolyline(ds[0]!)) > 30);
});

test("nextPending: chữ chưa xong kế tiếp, quay vòng; hết → -1", async () => {
  const { nextPending } = await import("./writing.ts");
  assert.equal(nextPending([true, false, true, false], 1), 3);
  assert.equal(nextPending([false, true, true, true], 1), 0);
  assert.equal(nextPending([false, true], 0), 0);
  assert.equal(nextPending([true, true], 0), -1);
  assert.equal(nextPending([false, false, false], -1), 0);
});

test("writingPrompt: Hán-Việt · nghĩa · số nét; thiếu Hán-Việt → —, thiếu nghĩa → bỏ", () => {
  assert.equal(writingPrompt(["NHẬT", "NHỰT"], "ngày", "4 nét"), "NHẬT / NHỰT · ngày · 4 nét");
  assert.equal(writingPrompt([], null, "1 stroke"), "— · 1 stroke");
});
