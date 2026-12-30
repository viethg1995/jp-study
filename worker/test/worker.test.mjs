// Test worker chấm bài với AI giả: bundle src/index.ts bằng esbuild (có sẵn cùng wrangler), không gọi mạng.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { build } from "esbuild";

const out = await build({ entryPoints: [new URL("../src/index.ts", import.meta.url).pathname], bundle: true, write: false, format: "esm", platform: "node", logLevel: "error" });
const worker = (await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`)).default;

const VIETNAMESE = /[ăđơưảãạẻẽẹỉĩịỏõọủũụỳỷỹỵ\u1ea0-\u1ef9]/iu;
const ORIGIN = "http://localhost:4321";

/** Môi trường giả: KV trong bộ nhớ, AI trả đúng số câu của đề; `calls` = các yêu cầu gửi tới AI. */
function setup() {
  const kv = new Map();
  const calls = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ system: body.messages[0].content, user: body.messages[1].content });
    const n = body.messages[1].content.match(/^\d+\. /gm).length;
    const sentences = Array.from({ length: n }, (_, i) => ({ index: i + 1, learner: "x", verdict: "correct", corrected: "x", errors: [] }));
    const content = JSON.stringify({ overall: "good", summary_vi: `lần ${calls.length}`, sentences });
    return new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop" }] }));
  };
  const env = {
    ALLOWED_ORIGINS: ORIGIN,
    PROVIDERS: "openai-compat",
    OPENAI_COMPAT_API_KEY: "k",
    OPENAI_COMPAT_BASE_URL: "https://ai.test/v1",
    OPENAI_COMPAT_MODEL: "m",
    CACHE: { get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => void kv.set(k, v) },
  };
  const grade = async (body) => {
    const pending = [];
    const req = new Request("https://w.test/grade", { method: "POST", headers: { origin: ORIGIN }, body: JSON.stringify(body) });
    const res = await worker.fetch(req, env, { waitUntil: (p) => pending.push(p) });
    await Promise.all(pending);
    return { status: res.status, body: await res.json() };
  };
  return { kv, calls, grade };
}

test("không gửi lang = tiếng Việt, khóa cache giữ dạng cũ", async () => {
  const { kv, calls, grade } = setup();
  assert.equal((await grade({ exerciseId: "t-01-01", answer: "わたしはランです。" })).status, 200);
  assert.match(calls[0].system, /Bạn là giáo viên/);
  const hash = createHash("sha256").update("2|t-01-01||わたしはランです。").digest("hex"); // "2" = PROMPT_VERSION
  assert.deepEqual([...kv.keys()], [`grade:t-01-01:${hash}`]);
  assert.equal((await grade({ exerciseId: "t-01-01", lang: "vi", answer: "わたしはランです。" })).body.cached, true);
});

test("cùng đề, cùng bài làm: hai lang có hai kết quả riêng", async () => {
  const { calls, grade } = setup();
  const req = { exerciseId: "t-01-01", answer: "わたしはランです。" };
  const vi = await grade(req);
  const en = await grade({ ...req, lang: "en" });
  assert.equal(calls.length, 2);
  assert.notEqual(vi.body.result.summary_vi, en.body.result.summary_vi);
  assert.equal((await grade({ ...req, lang: "en" })).body.cached, true);
});

test("lang = en: prompt không còn chữ Việt, đúng chiều", async () => {
  const { calls, grade } = setup();
  await grade({ exerciseId: "t-01-01", lang: "en", answer: "a" });
  await grade({ exerciseId: "t-01-02", lang: "en", answer: "a" }); // đề gốc đã là tiếng Anh
  await grade({ exerciseId: "p-n5-001", direction: "ja-vi", lang: "en", answer: "a" });
  await grade({ exerciseId: "p-n3-001", direction: "vi-ja", lang: "en", answer: "a" });
  assert.equal(calls.length, 4);
  for (const c of calls) assert.doesNotMatch(c.system + c.user, VIETNAMESE);
  assert.match(calls[2].system, /FROM Japanese into English/);
  assert.match(calls[2].user, /Direction: Japanese → English/);
  assert.match(calls[3].system, /into Japanese/);
  assert.match(calls[3].user, /Direction: English → Japanese/);
});

test("yêu cầu sai → mã lỗi", async () => {
  const { calls, grade } = setup();
  const code = async (b) => { const r = await grade(b); return `${r.status} ${r.body.error}`; };
  assert.equal(await code({ exerciseId: "t-01-01", lang: "fr", answer: "a" }), "400 bad_request");
  assert.equal(await code({ exerciseId: "t-01-01", lang: null, answer: " " }), "400 bad_request");
  assert.equal(await code({ exerciseId: "p-n5-001", lang: "en", answer: "a" }), "400 bad_request"); // thiếu direction
  assert.equal(await code({ exerciseId: "t-99-99", lang: "en", answer: "a" }), "404 unknown_exercise");
  assert.equal(calls.length, 0);
});
