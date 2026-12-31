import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { progressStore } from "./progress-store.ts";

interface P {
  stars: Record<string, number>;
  speed: string;
}
const parse = (raw: string | null): P => (raw ? (JSON.parse(raw) as P) : { stars: {}, speed: "vua" });
const star = (k: string) => (p: P): P => ({ ...p, stars: { ...p.stars, [k]: 3 } });
const items = new Map<string, string>();
let blocked = false;
const io = { read: (k: string): string | null => (blocked ? null : (items.get(k) ?? null)), write: (k: string, v: string): void => void (blocked || items.set(k, v)) };
beforeEach(() => {
  items.clear();
  blocked = false;
});

test("nơi khác ghi thêm sao → lần ghi sau giữ cả hai", () => {
  const s = progressStore("k", parse, io);
  s.update(star("a"));
  items.set("k", JSON.stringify({ stars: { a: 3, b: 2 }, speed: "nhanh" }));
  assert.deepEqual(s.update(star("c")), { stars: { a: 3, b: 2, c: 3 }, speed: "nhanh" });
  assert.deepEqual(parse(items.get("k")!), { stars: { a: 3, b: 2, c: 3 }, speed: "nhanh" });
});

test("đã đăng xuất ở tab khác (key bị xóa) → không ghi lại tiến độ cũ", () => {
  const s = progressStore("k", parse, io);
  s.update(star("a"));
  items.delete("k");
  assert.deepEqual(s.update(star("b")).stars, { b: 3 });
});

test("lựa chọn từ URL chưa ghi vào máy, giữ qua lần đọc lại, ghi cùng thay đổi đầu tiên", () => {
  const s = progressStore("k", parse, io);
  assert.equal(s.start({ speed: "cham" }).speed, "cham");
  assert.equal(items.size, 0);
  items.set("k", JSON.stringify({ stars: { b: 1 }, speed: "nhanh" }));
  assert.deepEqual(s.refresh(), { stars: { b: 1 }, speed: "cham" });
  s.update(star("a"));
  assert.equal(parse(items.get("k")!).speed, "cham");
});

test("không lưu được vào máy → vẫn nhớ trong lúc trang mở", () => {
  blocked = true;
  const s = progressStore("k", parse, io);
  s.update(star("a"));
  assert.deepEqual(s.update(star("b")).stars, { a: 3, b: 3 });
});
