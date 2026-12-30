import assert from "node:assert/strict";
import { test } from "node:test";
import { applyWrites, BACKUP, type Backup, buildBackup, hasProgress, MAX_SIZE, NOT_BACKED_UP, parseBackup, planImport, readerOf, type StorageIO, summarize } from "./backup.ts";
import { MAX_ITEMS } from "./quiz/wrong.ts";
import { KEYS } from "./storage.ts";

type Store = Map<string, string>;
const reader = (s: Store) => (k: string) => s.get(k) ?? null;
const NOW = new Date("2027-01-05T08:00:00.000Z");
const J = JSON.stringify;
const wrong = (items: Record<string, unknown>) => J({ v: 1, items });

/** Máy đã học: mọi key đều có dữ liệu. */
const full = (): Store =>
  new Map([
    [KEYS.quizWrong, wrong({ "v-read:mn-01-001": { w: 2, s: 1, t: 100 }, "k-hv:k-日": { w: 1, s: 0, t: 200 } })],
    [KEYS.gameShop, J({ v: 1, stars: { "1-sell": 3 }, best: { "1-sell": 500 }, coins: 900, sound: false, music: true, unlockAll: false })],
    [KEYS.gameShip, J({ v: 1, stars: { "n5-1-doc": 2 }, best: { "n5-1-doc": 80 }, answer: "type", music: false, sfx: true, speakHit: true, unlockAll: false, speed: "nhanh", ship: "tien-phong" })],
    [KEYS.gameShipKanji, J({ v: 1, stars: { "gt-n5-1-hv": 1 }, best: {}, answer: null, music: true, sfx: true, speakHit: true, unlockAll: true, speed: "vua", ship: "tien-phong" })],
    [KEYS.gameRail, J({ v: 1, stars: { "dong-tu-te-chia": 2 }, best: { "dong-tu-te-chia": 70 }, music: true, sfx: false, speakHit: true, unlockAll: false, speed: "vua" })],
    [KEYS.pairsLearned, J({ v: 1, items: ["wp-otto-tsuma"] })],
    [KEYS.lastLesson, "vocabulary/12"],
    [KEYS.theme, "dark"],
    [KEYS.fontScale, "m"],
    [KEYS.pitchShow, "0"],
    [KEYS.audioAuto, "1"],
  ]);

const backupOf = (data: Record<string, string>): Backup => {
  const r = parseBackup(J({ app: "lu-jp", v: 1, exportedAt: NOW.toISOString(), data }));
  assert.ok(r.ok);
  return r.backup;
};
function importInto(s: Store, b: Backup): Store {
  const out = new Map(s);
  for (const [k, v] of planImport(b, reader(s))) out.set(k, v);
  return out;
}
/** Gộp một key: máy nhận `cur`, bản nhập `inc` → giá trị sau khi nhập. */
const merged = (key: string, cur: string | null, inc: string): string | null =>
  importInto(cur === null ? new Map() : new Map([[key, cur]]), backupOf({ [key]: inc })).get(key) ?? null;
const json = (s: string | null) => JSON.parse(s ?? "null");

test("mọi key trong KEYS được khai đúng một lần: sao lưu hoặc không", () => {
  assert.deepEqual([...Object.keys(BACKUP), ...NOT_BACKED_UP].sort(), Object.values(KEYS).sort());
});

test("xuất → đọc → nhập vào máy trống: dữ liệu tương đương", () => {
  const src = full();
  assert.equal(src.size, Object.keys(BACKUP).length, "full() phải phủ mọi key");
  const r = parseBackup(J(buildBackup(reader(src), NOW)));
  assert.ok(r.ok);
  assert.equal(r.skipped, 0);
  assert.equal(r.backup.exportedAt, NOW.toISOString());
  const dst = importInto(new Map(), r.backup);
  assert.deepEqual([...dst.keys()].sort(), [...src.keys()].sort());
  const norm = (s: Store) => Object.fromEntries([...s].map(([k, v]) => [k, v.startsWith("{") ? JSON.parse(v) : v]));
  assert.deepEqual(norm(dst), norm(src));
});

test("nhập lần hai không đổi gì", () => {
  const b = buildBackup(reader(full()), NOW);
  const other: Store = new Map([
    [KEYS.quizWrong, wrong({ "v-read:mn-01-001": { w: 5, s: 0, t: 50 }, "v-read:mn-09-001": { w: 1, s: 0, t: 1 } })],
    [KEYS.gameShop, J({ v: 1, stars: { "2-sell": 1 }, best: {}, coins: 100 })],
    [KEYS.pairsLearned, J({ v: 1, items: ["wp-aku-akeru"] })],
  ]);
  for (const s of [new Map(), other, full()] as Store[]) {
    const once = importInto(s, b);
    assert.deepEqual(planImport(b, reader(once)), []);
  }
});

test("câu hay sai: mới hơn thắng, cùng lúc thì sai nhiều hơn, câu riêng của mỗi bên đều giữ", () => {
  const cur = wrong({ a: { w: 1, s: 0, t: 10 }, b: { w: 1, s: 2, t: 30 }, c: { w: 1, s: 0, t: 5 }, mine: { w: 1, s: 0, t: 1 } });
  const inc = wrong({ a: { w: 4, s: 1, t: 20 }, b: { w: 9, s: 0, t: 20 }, c: { w: 3, s: 0, t: 5 }, theirs: { w: 2, s: 0, t: 1 } });
  assert.deepEqual(json(merged(KEYS.quizWrong, cur, inc)).items, {
    a: { w: 4, s: 1, t: 20 }, b: { w: 1, s: 2, t: 30 }, c: { w: 3, s: 0, t: 5 }, mine: { w: 1, s: 0, t: 1 }, theirs: { w: 2, s: 0, t: 1 },
  });
});

test("câu hay sai: gộp quá giới hạn → bỏ câu cũ nhất", () => {
  const many = (p: string, t: number) => wrong(Object.fromEntries(Array.from({ length: MAX_ITEMS }, (_, i) => [`${p}:${i}`, { w: 1, s: 0, t }])));
  const items = json(merged(KEYS.quizWrong, many("old", 1), many("new", 2))).items;
  assert.equal(Object.keys(items).length, MAX_ITEMS);
  assert.ok(Object.keys(items).every((k) => k.startsWith("new:")));
});

test("game: sao / điểm cao hơn thắng, không kéo lùi; xu không cộng đôi; cài đặt giữ của máy nhận", () => {
  const cur = J({ v: 1, stars: { "1-sell": 3, "2-sell": 1 }, best: { "1-sell": 500 }, coins: 900, sound: false, music: true, unlockAll: false });
  const inc = J({ v: 1, stars: { "1-sell": 1, "2-sell": 2, "3-pay": 1 }, best: { "1-sell": 700 }, coins: 400, sound: true, music: false, unlockAll: true });
  assert.deepEqual(json(merged(KEYS.gameShop, cur, inc)), {
    v: 1, stars: { "1-sell": 3, "2-sell": 2, "3-pay": 1 }, best: { "1-sell": 700 }, coins: 900, sound: false, music: true, unlockAll: true,
  });
  assert.equal(json(merged(KEYS.gameShop, inc, cur)).coins, 900);

  const ship = json(merged(KEYS.gameShip, J({ v: 1, stars: {}, best: {}, speed: "cham", answer: "pick" }), full().get(KEYS.gameShip)!));
  assert.deepEqual([ship.stars, ship.speed, ship.answer], [{ "n5-1-doc": 2 }, "cham", "pick"]);
});

test("máy nhận có dữ liệu tốt hơn → không ghi gì", () => {
  const poorer = backupOf({
    [KEYS.gameRail]: J({ v: 1, stars: { "dong-tu-te-chia": 1 }, best: {} }),
    [KEYS.lastLesson]: "vocabulary/3",
    [KEYS.theme]: "light",
  });
  const s = full();
  const after = importInto(s, poorer);
  assert.deepEqual(json(after.get(KEYS.gameRail)!), json(s.get(KEYS.gameRail)!));
  assert.equal(after.get(KEYS.lastLesson), "vocabulary/12");
  assert.equal(after.get(KEYS.theme), "dark");
});

test("cặp từ: hợp; cài đặt và bài gần nhất: chỉ lấy khi máy nhận chưa có hoặc hỏng", () => {
  assert.deepEqual(json(merged(KEYS.pairsLearned, J({ v: 1, items: ["wp-b"] }), J({ v: 1, items: ["wp-a", "wp-b"] }))).items, ["wp-a", "wp-b"]);
  assert.equal(merged(KEYS.lastLesson, null, "vocabulary/n3/3"), "vocabulary/n3/3");
  assert.equal(merged(KEYS.lastLesson, "???", "vocabulary/5"), "vocabulary/5");
  assert.equal(merged(KEYS.quizWrong, "{hỏng", wrong({ a: { w: 1, s: 0, t: 1 } })), wrong({ a: { w: 1, s: 0, t: 1 } }));
});

test("nội dung sai → đúng loại lỗi", () => {
  const err = (t: string) => {
    const r = parseBackup(t);
    return r.ok ? null : r.error;
  };
  assert.equal(err(" \n"), "empty");
  assert.equal(err("{"), "not-json");
  for (const t of ["null", "1", "[]", "{}", J({ app: "x", v: 1, data: {} }), J({ app: "lu-jp", v: "1", data: {} }), J({ app: "lu-jp", v: 0, data: {} }), J({ app: "lu-jp", v: 1 }), J({ app: "lu-jp", v: 1, data: [] })])
    assert.equal(err(t), "not-ours", t);
  assert.equal(err(J({ app: "lu-jp", v: 2, data: {} })), "newer");
  assert.equal(err(" ".repeat(MAX_SIZE + 1)), "too-big");
  assert.equal(err(`\uFEFF${J({ app: "lu-jp", v: 1, data: {} })}`), null, "file có BOM vẫn đọc được");
});

test("mục lạ / hỏng bị bỏ và được đếm; __proto__ không làm bẩn object", () => {
  const r = parseBackup(
    `{"app":"lu-jp","v":1,"exportedAt":"hôm nay","data":{"other:key":"1","__proto__":"x","constructor":"x","${KEYS.known}":"{}","${KEYS.theme}":"tím","${KEYS.audioAuto}":1,"${KEYS.gameShop}":"{\\"v\\":9}","${KEYS.pitchShow}":"1"}}`,
  );
  assert.ok(r.ok);
  assert.deepEqual(Object.entries(r.backup.data), [[KEYS.pitchShow, "1"]]);
  assert.equal(r.skipped, 7);
  assert.equal(r.backup.exportedAt, "");

  const evil = `{"v":1,"items":{"__proto__":{"w":1,"s":0,"t":1},"a":{"w":1,"s":0,"t":1},"b":"hỏng"}}`;
  assert.deepEqual(Object.keys(json(merged(KEYS.quizWrong, null, evil)).items), ["a"]);
  assert.equal(({} as Record<string, unknown>).w, undefined);
});

test("ghi lỗi giữa chừng → trả lại đúng giá trị cũ", () => {
  const s: Store = new Map([["a", "1"], ["b", "2"]]);
  const io: StorageIO = {
    read: reader(s),
    write: (k, v) => (v === "đầy" ? false : (s.set(k, v), true)),
    remove: (k) => void s.delete(k),
  };
  assert.equal(applyWrites([["a", "mới"], ["c", "mới"], ["b", "đầy"]], io), false);
  assert.deepEqual(Object.fromEntries(s), { a: "1", b: "2" });
  assert.equal(applyWrites([["a", "mới"], ["c", "mới"]], io), true);
  assert.deepEqual(Object.fromEntries(s), { a: "mới", b: "2", c: "mới" });
});

test("tóm tắt; chỉ có cài đặt thì chưa tính là có tiến độ", () => {
  const b = buildBackup(reader(full()), NOW);
  const s = summarize(readerOf(b));
  assert.deepEqual(s, { wrong: 2, stars: { shop: 3, ship: 2, shipKanji: 1, rail: 2 }, pairs: 1, lastLesson: "Bài 12" });
  assert.ok(hasProgress(s));
  assert.equal(hasProgress(summarize(reader(new Map([[KEYS.theme, "dark"]])))), false);
  assert.ok(hasProgress(summarize(reader(new Map([[KEYS.lastLesson, "vocabulary/1"]])))));
});
