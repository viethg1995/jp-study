import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { MAX_ITEMS } from "../quiz/wrong.ts";
import { KEYS } from "../storage.ts";
import { decode, encode, encodePlain } from "./code.ts";
import { applyWrites, type Data, fingerprint, hasProgress, MAX_SIZE, NOT_SYNCED, packText, parsePack, planMerge, planReplace, snapshot, type StorageIO, summarize, SYNC_SCHEMA, SYNCED } from "./data.ts";

type Store = Map<string, string>;
const reader = (s: Store) => (k: string) => s.get(k) ?? null;
const J = JSON.stringify;
const json = (s: string | null | undefined) => JSON.parse(s ?? "null");
const wrong = (items: Record<string, unknown>) => J({ v: 1, items });
/** Máy đã học: mọi key đồng bộ đều có dữ liệu. */
const full = (): Store =>
  new Map([
    [KEYS.quizWrong, wrong({ "v-read:mn-01-001": { w: 2, s: 1, t: 100 }, "k-hv:k-日": { w: 1, s: 0, t: 200 } })],
    [KEYS.gameShop, J({ v: 1, stars: { "1-sell": 3 }, best: { "1-sell": 500 }, coins: 900, sound: false, music: true, unlockAll: false })],
    [KEYS.gameShip, J({ v: 1, stars: { "n5-1-doc": 2 }, best: { "n5-1-doc": 80 }, answer: "type", music: false, sfx: true, speakHit: true, unlockAll: false, speed: "nhanh", ship: "tien-phong" })],
    [KEYS.gameShipKanji, J({ v: 1, stars: { "gt-n5-1-hv": 1 }, best: {}, answer: null, music: true, sfx: true, speakHit: true, unlockAll: true, speed: "vua", ship: "tien-phong" })],
    [KEYS.gameRail, J({ v: 1, stars: { "dong-tu-te-chia": 2 }, best: { "dong-tu-te-chia": 70 }, music: true, sfx: false, speakHit: true, unlockAll: false, speed: "vua" })],
    [KEYS.pairsLearned, J({ v: 1, items: ["wp-otto-tsuma"] })],
    [KEYS.lastLesson, "vocabulary/12"],
    [KEYS.pitchShow, "0"],
    [KEYS.audioAuto, "1"],
  ]);
const apply = (s: Store, writes: ReturnType<typeof planMerge>): Store => {
  const out = new Map(s);
  for (const [k, v] of writes) v === null ? out.delete(k) : out.set(k, v);
  return out;
};
const merged = (key: string, cur: string | null, inc: string): string | undefined =>
  apply(cur === null ? new Map() : new Map([[key, cur]]), planMerge(parsePack(packText({ [key]: inc }))!, reader(cur === null ? new Map() : new Map([[key, cur]])))).get(key);

test("mọi key trong KEYS khai đúng một lần; đổi danh sách key đồng bộ phải tăng SYNC_SCHEMA", () => {
  assert.deepEqual([...Object.keys(SYNCED), ...NOT_SYNCED].sort(), Object.values(KEYS).sort());
  // Thêm dòng mới cho số mới, KHÔNG sửa dòng của số đã phát hành.
  const KEYS_OF: Record<number, string[]> = {
    1: ["jp:audio:auto", "jp:game:rail", "jp:game:ship", "jp:game:ship-kanji", "jp:game:shop", "jp:last-lesson", "jp:pairs:learned", "jp:pitch:show", "jp:quiz:wrong"],
  };
  assert.deepEqual(Object.keys(SYNCED).sort(), KEYS_OF[SYNC_SCHEMA]);
  assert.equal(Math.max(...Object.keys(KEYS_OF).map(Number)), SYNC_SCHEMA);
});

test("đóng gói → mở ở máy khác: dữ liệu tương đương, cả nén lẫn không nén", async () => {
  const src = snapshot(reader(full()));
  assert.equal(Object.keys(src).length, Object.keys(SYNCED).length, "full() phải phủ mọi key");
  for (const code of [await encode(src), await encode(src, false), encodePlain(src)]) {
    assert.match(code, /^1[gj]\.[\w-]+$/);
    assert.deepEqual(await decode(code), src);
  }
  const dst = apply(new Map(), planReplace(src, () => null));
  assert.equal(fingerprint(snapshot(reader(dst))), fingerprint(src));
  assert.deepEqual(await decode(await encode({})), {});
});

test("gói hỏng, lạ, quá lớn → null chứ không phải rỗng", async () => {
  const code = await encode(snapshot(reader(full())));
  const b64 = (b: Uint8Array): string => Buffer.from(b).toString("base64url");
  const bomb = `1g.${b64(gzipSync(Buffer.alloc(MAX_SIZE * 20, 32)))}`;
  for (const bad of ["", "xin chào", "2g.abcd", "1x.abcd", code.slice(0, -20), `1g.${"A".repeat(40)}`, `1j.${b64(Uint8Array.of(0xff, 0x7b))}`, `1j.${b64(Buffer.from("[]"))}`, `1j.${b64(Buffer.from('{"v":2,"data":{}}'))}`, bomb]) assert.equal(await decode(bad), null, bad.slice(0, 40));
});

test("mục lạ, hỏng, không thuộc danh sách bị bỏ; __proto__ không làm bẩn object", () => {
  const d = parsePack(`{"v":1,"data":{"other":"1","__proto__":"x","constructor":"x","${KEYS.auth}":"{}","${KEYS.theme}":"dark","${KEYS.audioAuto}":1,"${KEYS.gameShop}":"{\\"v\\":9}","${KEYS.pitchShow}":"1"}}`);
  assert.deepEqual(Object.entries(d!), [[KEYS.pitchShow, "1"]]);
  const evil = `{"v":1,"items":{"__proto__":{"w":1,"s":0,"t":1},"a":{"w":1,"s":0,"t":1},"b":"hỏng"}}`;
  assert.deepEqual(Object.keys(json(merged(KEYS.quizWrong, null, evil)).items), ["a"]);
});

test("gộp hai lần như một lần; máy tốt hơn thì không ghi gì", () => {
  const inc = snapshot(reader(full()));
  for (const s of [new Map(), new Map([[KEYS.pairsLearned, J({ v: 1, items: ["wp-a"] })]]), full()] as Store[]) {
    const once = apply(s, planMerge(inc, reader(s)));
    assert.deepEqual(planMerge(inc, reader(once)), []);
  }
});

test("câu hay sai: mới hơn thắng, cùng lúc thì sai nhiều hơn, câu riêng của mỗi bên đều giữ, quá giới hạn bỏ câu cũ", () => {
  const cur = wrong({ a: { w: 1, s: 0, t: 10 }, b: { w: 1, s: 2, t: 30 }, c: { w: 1, s: 0, t: 5 }, mine: { w: 1, s: 0, t: 1 } });
  const inc = wrong({ a: { w: 4, s: 1, t: 20 }, b: { w: 9, s: 0, t: 20 }, c: { w: 3, s: 0, t: 5 }, theirs: { w: 2, s: 0, t: 1 } });
  assert.deepEqual(json(merged(KEYS.quizWrong, cur, inc)).items, { a: { w: 4, s: 1, t: 20 }, b: { w: 1, s: 2, t: 30 }, c: { w: 3, s: 0, t: 5 }, mine: { w: 1, s: 0, t: 1 }, theirs: { w: 2, s: 0, t: 1 } });
  const many = (p: string, t: number) => wrong(Object.fromEntries(Array.from({ length: MAX_ITEMS }, (_, i) => [`${p}:${i}`, { w: 1, s: 0, t }])));
  const ids = Object.keys(json(merged(KEYS.quizWrong, many("old", 1), many("new", 2))).items);
  assert.ok(ids.length === MAX_ITEMS && ids.every((k) => k.startsWith("new:")));
});

test("game: sao / điểm cao hơn thắng; xu không cộng đôi; cài đặt giữ của máy; cặp từ lấy hợp", () => {
  const cur = J({ v: 1, stars: { "1-sell": 3, "2-sell": 1 }, best: { "1-sell": 500 }, coins: 900, sound: false, music: true, unlockAll: false });
  const inc = J({ v: 1, stars: { "1-sell": 1, "2-sell": 2, "3-pay": 1 }, best: { "1-sell": 700 }, coins: 400, sound: true, music: false, unlockAll: true });
  assert.deepEqual(json(merged(KEYS.gameShop, cur, inc)), { v: 1, stars: { "1-sell": 3, "2-sell": 2, "3-pay": 1 }, best: { "1-sell": 700 }, coins: 900, sound: false, music: true, unlockAll: true });
  assert.deepEqual(json(merged(KEYS.pairsLearned, J({ v: 1, items: ["wp-b"] }), J({ v: 1, items: ["wp-a", "wp-b"] }))).items, ["wp-a", "wp-b"]);
  assert.equal(merged(KEYS.lastLesson, "vocabulary/3", "vocabulary/5"), "vocabulary/3");
  assert.equal(merged(KEYS.lastLesson, "???", "vocabulary/5"), "vocabulary/5");
});

test("thay: đúng bằng bản nhận về, xóa key thừa, không đụng giao diện và đăng nhập", () => {
  const s = full().set(KEYS.theme, "dark").set(KEYS.auth, "x");
  const inc: Data = { [KEYS.lastLesson]: "vocabulary/3" };
  const out = apply(s, planReplace(inc, reader(s)));
  assert.deepEqual(Object.fromEntries(out), { [KEYS.lastLesson]: "vocabulary/3", [KEYS.theme]: "dark", [KEYS.auth]: "x" });
});

test("ghi lỗi giữa chừng → trả lại đúng như cũ, kể cả key đã xóa", () => {
  const s: Store = new Map([["a", "1"], ["b", "2"], ["d", "4"]]);
  const io: StorageIO = { read: reader(s), write: (k, v) => (v === "đầy" ? false : (s.set(k, v), true)), remove: (k) => void s.delete(k) };
  assert.equal(applyWrites([["a", "mới"], ["d", null], ["c", "mới"], ["b", "đầy"]], io), false);
  assert.deepEqual(Object.fromEntries(s), { a: "1", b: "2", d: "4" });
  assert.equal(applyWrites([["a", "mới"], ["d", null]], io), true);
  assert.deepEqual(Object.fromEntries(s), { a: "mới", b: "2" });
});

test("tóm tắt; chỉ có cài đặt và bài mở gần nhất thì chưa tính là có tiến độ", () => {
  assert.deepEqual(summarize(reader(full())), { wrong: 2, stars: 8, pairs: 1 });
  assert.ok(!hasProgress(summarize(reader(new Map([[KEYS.lastLesson, "vocabulary/1"], [KEYS.pitchShow, "0"]])))));
});
