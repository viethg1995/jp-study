import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadPitchPairs, loadVocab, loadWordPairs } from "../test/data.ts";
import { audioUrl, pickJaVoice, speechFromKana, speechFromRuby } from "./audio.ts";
import { audioManifest } from "./schemas.ts";

test("audioUrl: ghép BASE_URL có / không có dấu /", () => {
  assert.equal(audioUrl("/", "mn-01-001"), "/audio/vocab/mn-01-001.mp3");
  assert.equal(audioUrl("/jp-study/", "mn-01-001-e1"), "/jp-study/audio/vocab/mn-01-001-e1.mp3");
  assert.equal(audioUrl("/jp-study", "n3-001"), "/jp-study/audio/vocab/n3-001.mp3");
});

test("speechFromKana: bỏ ～, '/' → '、'", () => {
  assert.equal(speechFromKana("～さん"), "さん");
  assert.equal(speechFromKana("～が、～"), "が");
  assert.equal(speechFromKana("おっと/しゅじん"), "おっと、しゅじん");
  assert.equal(speechFromKana("おじいさん／ おじいちゃん"), "おじいさん、おじいちゃん");
});

test("speechFromRuby: lấy furigana, bỏ [[ ]]", () => {
  assert.equal(speechFromRuby("[[{私|わたし}]]は{学生|がくせい}です。"), "わたしはがくせいです。");
});

test("pickJaVoice: ưu tiên ja-JP + giọng cài trên máy; không có ja → null", () => {
  const v = (lang: string, name: string, localService: boolean) => ({ lang, name, localService });
  assert.equal(pickJaVoice([v("en-US", "a", true)]), null);
  assert.equal(pickJaVoice([v("ja", "a", true), v("ja-JP", "b", false), v("ja_JP", "c", true)])?.name, "c");
});

test("dữ liệu thật: manifest hợp lệ, mỗi mục ứng với một từ / câu ví dụ / file nghe trọng âm (-p), file tồn tại", () => {
  const dataDir = fileURLToPath(new URL("../../../data/audio/", import.meta.url));
  const m = audioManifest.parse(JSON.parse(readFileSync(`${dataDir}manifest.json`, "utf-8")));
  const ids = new Set(loadVocab().flatMap((e) => [e.id, ...e.examples.map((x) => x.id)]));
  for (const p of loadPitchPairs()) for (const x of p.members) ids.add(x.audio_id);
  // Câu của cặp tự / tha (plan/cap-tu đợt 3): <id cặp>-a / -b
  for (const p of loadWordPairs().pairs) for (const [s, x] of [["a", p.a], ["b", p.b]] as const) if (x.example) ids.add(`${p.id}-${s}`);
  for (const it of m.items) {
    assert.ok(ids.has(it.id), `manifest có id không còn trong data: ${it.id}`);
    assert.equal(it.file, `vocab/${it.id}.mp3`);
  }
  // Đợt 1 (D2): mọi từ + câu ví dụ Minna có audio
  const minna = loadVocab().filter((e) => e.book === "minna");
  const have = new Set(m.items.map((i) => i.id));
  const missing = minna.flatMap((e) => [e.id, ...e.examples.map((x) => x.id)]).filter((id) => !have.has(id));
  assert.deepEqual(missing, []);
  for (const it of m.items.slice(0, 50)) readFileSync(`${dataDir}${it.file}`);
});
