import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { loadAudioManifest } from "../../test/audio-data.ts";
import { loadPitchPairs, loadVocab } from "../../test/data.ts";
import { vi } from "../../i18n/vi.ts";
import { buildPairDeck } from "./pair.ts";

const pairs = loadPitchPairs();
const href = (id: string): string => `x/#${id}`;

describe("v-pair: nghe phân biệt trọng âm", () => {
  test("mỗi từ một câu; nhiễu là từ khác trọng âm cùng nhóm; đọc kèm が với danh từ", () => {
    const { items, dropped } = buildPairDeck(pairs, href, () => true, vi);
    assert.deepEqual(dropped, []);
    assert.equal(items.length, pairs.reduce((n, p) => n + p.members.length, 0));
    const hashi = items.find((x) => x.id === "v-pair:mn-07-011")!;
    assert.equal(hashi.answer, "箸 · Đũa");
    assert.deepEqual(hashi.pool, ["橋 · Cầu"]);
    assert.equal(hashi.prompt, "はしが");
    assert.equal(hashi.audio?.src, "audio/vocab/mn-07-011-p.mp3");
  });

  test("thiếu file của một từ → bỏ cả nhóm", () => {
    const { items } = buildPairDeck(pairs, href, (id) => id !== "mn-07-011-p", vi);
    assert.ok(!items.some((x) => x.prompt === "はしが"));
    assert.ok(items.length > 0);
  });

  test("dữ liệu thật: có audio, trọng âm khớp thẻ từ", () => {
    const audio = new Set(loadAudioManifest().items.map((i) => i.id));
    const vocab = new Map(loadVocab().map((e) => [e.id, e]));
    for (const p of pairs) {
      assert.equal(new Set(p.members.map((m) => m.accent)).size, p.members.length, p.kana);
      for (const m of p.members) {
        assert.ok(audio.has(m.audio_id), `thiếu audio ${m.audio_id}`);
        const pitch = vocab.get(m.vocab_id)?.pitch;
        assert.ok((pitch?.dict_form ?? pitch?.items[0])?.accents.includes(m.accent), m.vocab_id);
      }
    }
  });
});
