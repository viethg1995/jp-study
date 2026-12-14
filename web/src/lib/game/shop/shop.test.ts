// Bất biến game Cửa hàng 数え trên dữ liệu thật (data/game/shop.json + data/counters.json).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { loadCounters, loadShop } from "../../../test/data.ts";
import { mulberry32 } from "../../quiz/random.ts";
import { MODEL_PRICE, buildGameData } from "./data.ts";
import { LEVELS, MODES, firstLevelOf, levelItems } from "./levels.ts";
import { type Order, generateOrders, yenDistractors, yenKana } from "./orders.ts";
import { emptyProgress, isUnlocked, parseProgress, recordRound } from "./progress.ts";
import { ShopSession, summarize } from "./session.ts";

const data = buildGameData(loadShop(), loadCounters());

function allOrders(seed: number): Order[] {
  const out: Order[] = [];
  for (const level of LEVELS)
    for (const mode of MODES) out.push(...generateOrders(data, level, mode.id, levelItems(data, level), mulberry32(seed + level.id)));
  return out;
}

describe("dữ liệu game", () => {
  test("mọi màn có ≥ 8 món và đủ trợ số từ", () => {
    for (const level of LEVELS) {
      const items = levelItems(data, level);
      assert.ok(items.length >= 8, `${level.label}: ${items.length} món`);
      for (const c of level.counters) assert.ok(items.some((i) => i.counter === c), `${level.label}: không có món đếm bằng ${c}`);
    }
  });

  test("món đếm bằng trợ số từ có trong dữ liệu, đủ cách đọc 1–10", () => {
    for (const i of data.items)
      for (const c of [i.counter, ...i.also]) assert.equal(Object.keys(data.counters[c]?.readings ?? {}).length, 10, `${i.id} ${c}`);
  });

  test("màn 1 chỉ có món từ vựng bài ≤ 11", () => {
    assert.ok(levelItems(data, LEVELS[0]!).every((i) => i.lesson <= 11));
  });

  test("firstLevelOf: つ → màn 1, 本 → màn 2, 冊 → màn 3, 時 → không có", () => {
    assert.equal(firstLevelOf("c-tsu")?.id, 1);
    assert.equal(firstLevelOf("c-hon")?.id, 2);
    assert.equal(firstLevelOf("c-satsu")?.id, 3);
    assert.equal(firstLevelOf("c-ji"), undefined);
  });
});

describe("đơn hàng — bất biến (nhiều seed)", () => {
  const orders = [1, 2, 3, 42, 2026].flatMap(allOrders);

  test("cùng seed → cùng chuỗi đơn", () => {
    const a = generateOrders(data, LEVELS[1]!, "sell", levelItems(data, LEVELS[1]!), mulberry32(7));
    const b = generateOrders(data, LEVELS[1]!, "sell", levelItems(data, LEVELS[1]!), mulberry32(7));
    assert.deepEqual(a.map((o) => o.ja), b.map((o) => o.ja));
  });

  test("câu lựa chọn: 4 lựa chọn khác nhau, đúng một lựa chọn được chấp nhận", () => {
    for (const o of orders) {
      if (o.mode === "sell") continue;
      assert.equal(new Set(o.options).size, 4, `${o.mode} ${o.ja}: ${o.options}`);
      assert.equal(o.options.filter((x) => o.accepted.includes(x)).length, 1, `${o.mode} ${o.ja}: ${o.options} / ${o.accepted}`);
    }
  });

  test("bán hàng: món khách gọi có trên kệ, kệ không trùng món, câu không còn chỗ trống", () => {
    for (const o of orders) {
      assert.ok(!/\{[a-z]+\}/.test(o.ja) && !/\{[a-z]+\}/.test(o.vi), o.ja);
      if (o.mode !== "sell") continue;
      assert.ok(o.shelf.includes(o.item.id));
      assert.equal(new Set(o.shelf).size, o.shelf.length);
      assert.ok(o.ja.includes(o.reading), `câu phải có cách đọc số: ${o.ja}`);
      assert.ok(!/\d/.test(o.ja), `câu bán hàng không lộ chữ số: ${o.ja}`);
    }
  });

  test("một ca không lặp cặp (món, số)", () => {
    for (const level of LEVELS) {
      const os = generateOrders(data, level, "stock", levelItems(data, level), mulberry32(level.id));
      const keys = os.map((o) => (o.mode === "stock" ? `${o.item.id}-${o.n}` : ""));
      assert.equal(new Set(keys).size, keys.length);
      assert.equal(os.length, level.customers);
    }
  });

  test("có cả ô biến âm lẫn ô thường trong một ca", () => {
    const os = generateOrders(data, LEVELS[2]!, "stock", levelItems(data, LEVELS[2]!), mulberry32(5));
    const changed = os.filter((o) => o.mode === "stock" && data.counters[o.item.counter]!.readings[String(o.n)]!.changed).length;
    assert.ok(changed > 0 && changed < os.length, `${changed}/${os.length}`);
  });

  test("thu ngân: món có giá, tổng = Σ giá × số", () => {
    for (const o of orders) {
      if (o.mode !== "pay") continue;
      assert.ok(o.lines.every((l) => MODEL_PRICE[l.item.model] === l.price));
      assert.equal(o.total, o.lines.reduce((s, l) => s + l.price * l.n, 0));
    }
  });
});

describe("đọc tiền", () => {
  test("cách đọc đã biết", () => {
    assert.equal(yenKana(380), "さんびゃくはちじゅうえん");
    assert.equal(yenKana(1380), "せんさんびゃくはちじゅうえん");
    assert.equal(yenKana(8600), "はっせんろっぴゃくえん");
    assert.equal(yenKana(29800), "にまんきゅうせんはっぴゃくえん");
    assert.throws(() => yenKana(385));
  });

  test("nhiễu: lỗi biến âm, không trùng đáp án", () => {
    const d = yenDistractors(300, mulberry32(1));
    assert.equal(d.length, 3);
    assert.ok(!d.includes(yenKana(300)));
    assert.ok(d.some((x) => x === "さんひゃくえん" || x === "さんぴゃくえん"));
  });
});

describe("ca làm", () => {
  const level = LEVELS[0]!;
  const items = levelItems(data, level);

  test("bán hàng: đúng món đúng số → đúng, cộng xu, combo", () => {
    const orders = generateOrders(data, level, "sell", items, mulberry32(3));
    const s = new ShopSession(orders, { patienceMs: 30_000 });
    const o = s.current;
    assert.equal(o.mode, "sell");
    if (o.mode !== "sell") return;
    for (let i = 0; i < o.n; i++) assert.ok(s.add(o.item.id));
    const r = s.submit()!;
    assert.ok(r.ok);
    assert.equal(r.quizId, `n-ctr:${o.item.counter}-${o.n}`);
    assert.ok(s.coins >= 10 + 30);
    s.next();
    assert.equal(s.phase, "serving");
    assert.equal(s.basketTotal(), 0);
  });

  test("bán hàng: thừa một món khác → sai, mất mạng, giỏ trống thì không giao được", () => {
    const orders = generateOrders(data, level, "sell", items, mulberry32(4));
    const s = new ShopSession(orders, { patienceMs: null });
    const o = s.current;
    if (o.mode !== "sell") return assert.fail();
    assert.equal(s.submit(), null);
    for (let i = 0; i < o.n; i++) s.add(o.item.id);
    s.add(o.shelf.find((id) => id !== o.item.id)!);
    assert.equal(s.submit()!.ok, false);
    assert.equal(s.lives, 2);
    assert.equal(s.combo, 0);
  });

  test("hết giờ → sai; hết 3 mạng → kết thúc, 0 sao", () => {
    const orders = generateOrders(data, level, "stock", items, mulberry32(5));
    const s = new ShopSession(orders, { patienceMs: 1000 });
    for (let i = 0; i < 3; i++) {
      assert.equal(s.tick(400), null);
      const r = s.tick(700)!;
      assert.ok(r.timeout && !r.ok);
      s.next();
    }
    assert.equal(s.phase, "over");
    const sum = summarize(s);
    assert.equal(sum.stars, 0);
    assert.ok(sum.failed);
  });

  test("đúng hết → 3 sao; không giới hạn giờ thì tick không làm gì", () => {
    const orders = generateOrders(data, level, "counter", items, mulberry32(6));
    const s = new ShopSession(orders, { patienceMs: null });
    while (s.phase !== "over") {
      assert.equal(s.tick(1e9), null);
      const o = s.current;
      if (o.mode === "sell") return assert.fail();
      s.choose(o.accepted.find((a) => o.options.includes(a))!);
      s.next();
    }
    const sum = summarize(s);
    assert.equal(sum.correct, orders.length);
    assert.equal(sum.stars, 3);
    assert.equal(sum.bestCombo, orders.length);
  });
});

describe("tiến độ", () => {
  test("dữ liệu hỏng / phiên bản khác → rỗng", () => {
    assert.deepEqual(parseProgress("{"), emptyProgress());
    assert.deepEqual(parseProgress('{"v":9}'), emptyProgress());
    assert.deepEqual(parseProgress(null), emptyProgress());
  });

  test("giữ sao tốt nhất, cộng dồn xu, lọc khóa lạ", () => {
    let p = recordRound(emptyProgress(), 1, "sell", 2, 100);
    p = recordRound(p, 1, "sell", 1, 50);
    assert.equal(p.stars["1-sell"], 2);
    assert.equal(p.best["1-sell"], 100);
    assert.equal(p.coins, 150);
    const back = parseProgress(JSON.stringify({ ...p, stars: { ...p.stars, "x-y": 3, "2-sell": 9 } }));
    assert.deepEqual(back.stars, { "1-sell": 2, "2-sell": 3 });
  });

  test("mở màn: màn 2 cần ≥ 1 sao ở màn 1; Mở tất cả", () => {
    const p = emptyProgress();
    assert.ok(isUnlocked(p, 1));
    assert.ok(!isUnlocked(p, 2));
    assert.ok(isUnlocked(recordRound(p, 1, "counter", 1, 0), 2));
    assert.ok(!isUnlocked(recordRound(p, 1, "counter", 0, 0), 2));
    assert.ok(isUnlocked({ ...p, unlockAll: true }, 4));
  });
});

describe("bố cục 3D", async () => {
  const { stockSpots, sellSpots, overlaps, STOCK_CELL } = await import("./layout.ts");

  test("kiểm kho: đủ N vật, không chồng nhau (mọi N 1–10, nhiều seed)", () => {
    for (let seed = 1; seed <= 30; seed++)
      for (let n = 1; n <= 10; n++) {
        const spots = stockSpots(n, mulberry32(seed * 100 + n));
        assert.equal(spots.length, n);
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(!overlaps(spots[i]!, spots[j]!, STOCK_CELL * 0.6), `seed ${seed} n ${n}`);
      }
  });

  test("bán hàng: 6 ô khác nhau", () => {
    const s = sellSpots(6);
    assert.equal(new Set(s.map((p) => `${p.x},${p.y}`)).size, 6);
  });
});
