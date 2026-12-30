// Bản tiếng Anh của các game (plan/da-ngon-ngu Q9) — dữ liệu dịch thật ở data/i18n/en/.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { shopCounts, shopTemplate } from "../../i18n/content.ts";
import { en } from "../../i18n/en.ts";
import { fill } from "../../i18n/format.ts";
import { loadCounters, loadKanjiSource, loadShop, loadTr } from "../../test/data.ts";
import { kanjiLessonRanges } from "../quiz/kanji.ts";
import { mulberry32 } from "../quiz/random.ts";
import { RAIL_GROUPS, RAIL_MODES, stageLabel, stagesOf } from "./rail/stages.ts";
import { emptyProgress, totalStars } from "./ship/progress.ts";
import { SHIP_MODELS } from "./ship/ships.ts";
import { VOCAB_MODES } from "./ship/sources/vocab.ts";
import { kanjiShipSource } from "./ship/sources/kanji.ts";
import { buildGameData } from "./shop/data.ts";
import { LEVELS, MODES, levelItems } from "./shop/levels.ts";
import { generateOrders } from "./shop/orders.ts";
import { railText, shipText, shopText } from "./text.ts";

const g = en.game;

test("mọi màn / chế độ / tàu có tên trong từ điển", () => {
  for (const m of RAIL_MODES) {
    assert.ok(g.rail.modes[m.id]);
    for (const group of RAIL_GROUPS) for (const s of stagesOf(group, m.id)) assert.ok(stageLabel(g.rail.stages, group, s));
  }
  for (const m of SHIP_MODELS) assert.ok(g.ship.models[m.id].label);
  for (const m of VOCAB_MODES) assert.ok((g.ship.vocab.modes as Record<string, unknown>)[m.id], m.id);
  for (const m of MODES) assert.ok(g.shop.modes[m.id].label);
  for (const l of LEVELS) assert.ok(g.shop.levels[l.id].label);
});

test("chữ gửi xuống script là JSON thuần (không có hàm bị rơi mất)", () => {
  for (const text of [railText(g), shipText(g), shopText(g)]) assert.deepEqual(JSON.parse(JSON.stringify(text)), text);
});

test("Phi thuyền Kanji tiếng Anh: không có chế độ Hán-Việt, sao của chế độ đó không được tính", () => {
  const modes = kanjiShipSource(kanjiLessonRanges(loadKanjiSource()), g.ship.kanji, "en").modes.map((m) => m.id);
  assert.deepEqual(modes, ["doc", "nghia", "chu"]);
  const p = { ...emptyProgress(), stars: { "gt-n5-1-hv": 3, "gt-n5-1-doc": 2, "tv-n4-26-chu": 1 } };
  assert.equal(totalStars(p, modes), 3);
  assert.equal(totalStars(p), 6);
});

describe("Cửa hàng 数え tiếng Anh", () => {
  const tr = loadTr("shop");
  const counts = shopCounts(tr);
  const shop = loadShop();
  const data = buildGameData({ ...shop, templates: shop.templates.map((t) => shopTemplate(t, tr)) }, loadCounters(), { askCounter: g.shop.askCounter, counts });

  test("mọi món có tên số ít và số nhiều", () => {
    for (const i of shop.items) assert.equal(counts.get(i.id)?.length, 2, i.id);
  });

  test("câu của khách: 1 món → số ít, còn lại → số nhiều; hết chỗ trống, không lẫn tiếng Việt", () => {
    let one = 0;
    for (const level of LEVELS)
      for (const mode of MODES)
        for (let seed = 1; seed <= 20; seed++)
          for (const o of generateOrders(data, level, mode.id, levelItems(data, level), mulberry32(seed))) {
            assert.doesNotMatch(o.vi, /[{}]|[ăâđêôơưàáảãạ\u1ea0-\u1ef9]/i, o.vi);
            if (o.mode !== "sell") continue;
            const [single, many] = o.item.count!;
            if (o.n === 1) one++;
            assert.ok(o.vi.includes(`${o.n} ${o.n === 1 ? single : many}`), o.vi);
          }
    assert.ok(one > 0);
  });

  test("câu hỏi trợ số từ dùng số nhiều", () => {
    const [o] = generateOrders(data, LEVELS[0]!, "counter", levelItems(data, LEVELS[0]!), mulberry32(3));
    assert.ok(o && o.mode === "counter");
    assert.equal(o.vi, fill(g.shop.askCounter, { item: o.item.count![1] }));
  });
});
