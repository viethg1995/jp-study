import assert from "node:assert/strict";
import { test } from "node:test";
import type { CallResult } from "../api/client.ts";
import type { SyncBody, SyncSaved, SyncState } from "../api/contract.ts";
import { parseStore, recordAnswer } from "../quiz/wrong.ts";
import { KEYS } from "../storage.ts";
import { encode } from "./code.ts";
import { SYNC_SCHEMA } from "./data.ts";
import { clearProgress, isDirty, link, linkPlan, readState, sendLeaving, type SyncIO, syncOnce } from "./engine.ts";

/** BE giả, cùng luật với api/src/sync.ts. */
class Server {
  row: { rev: number; writeId: string; schema: number; data: string } | null = null;
  pushes = 0;
  pull(have: number): CallResult<SyncState> {
    const r = this.row;
    return r ? { ok: true, ...r, data: have === r.rev ? null : r.data } : { ok: true, rev: 0, writeId: null, schema: 0, data: null };
  }
  push(b: SyncBody): CallResult<SyncSaved> {
    this.pushes++;
    if (this.row?.writeId === b.writeId) return { ok: true, rev: this.row.rev };
    if (this.row && this.row.schema > b.schema) return { ok: false, error: "client_outdated" };
    if ((this.row?.rev ?? 0) !== b.baseRev) return { ok: false, error: "conflict" };
    this.row = { rev: b.baseRev + 1, writeId: b.writeId, schema: b.schema, data: b.data };
    return { ok: true, rev: this.row.rev };
  }
}

let ids = 0;
class Device implements SyncIO {
  store = new Map<string, string>();
  online = true;
  /** Yêu cầu tới BE nhưng trả lời không về. */
  loseReply = false;
  full = false;
  time = 1_800_000_000_000;
  beforePull: () => void = () => {};
  beforePush: () => void = () => {};
  server: Server;
  constructor(server: Server) {
    this.server = server;
  }
  read = (k: string): string | null => this.store.get(k) ?? null;
  write = (k: string, v: string): boolean => !this.full && (this.store.set(k, v), true);
  remove = (k: string): void => void this.store.delete(k);
  now = (): number => (this.time += 1000);
  newId = (): string => `id-${++ids}`;
  async pull(have: number): Promise<CallResult<SyncState>> {
    this.beforePull();
    await null;
    return this.online ? this.server.pull(have) : { ok: false, error: "network" };
  }
  async push(b: SyncBody): Promise<CallResult<SyncSaved>> {
    this.beforePush();
    await null;
    if (!this.online) return { ok: false, error: "network" };
    const r = this.server.push(b);
    return this.loseReply ? { ok: false, error: "network" } : r;
  }
  answer(id: string, ok: boolean): void {
    this.store.set(KEYS.quizWrong, JSON.stringify(recordAnswer(parseStore(this.read(KEYS.quizWrong)), id, ok, Math.floor(this.now() / 1000)).store));
  }
  get wrong(): string[] {
    return Object.keys(parseStore(this.read(KEYS.quizWrong)).items).sort();
  }
  sync = async (): Promise<string> => (await syncOnce(this, "mai")).status;
  get dirty(): boolean {
    return isDirty(this, readState(this)!);
  }
}
const pair = async (): Promise<[Device, Device, Server]> => {
  const s = new Server();
  const [a, b] = [new Device(s), new Device(s)];
  for (const d of [a, b]) assert.equal((await link(d, "mai", "replace")).status, "ok");
  return [a, b, s];
};

test("học ở A, B thấy; không đổi gì thì không gửi", async () => {
  const [a, b, s] = await pair();
  a.answer("x", false);
  assert.ok(a.dirty);
  assert.equal(await a.sync(), "ok");
  assert.ok(!a.dirty);
  assert.deepEqual(await syncOnce(b, "mai"), { status: "ok", applied: true });
  assert.deepEqual(b.wrong, ["x"]);
  for (let i = 0; i < 5; i++) for (const d of [a, b]) assert.deepEqual(await syncOnce(d, "mai"), { status: "ok", applied: false });
  assert.equal(s.pushes, 1);
});

test("máy không đổi lấy nguyên bản BE: câu đã nhớ ở máy kia không quay lại", async () => {
  const [a, b] = await pair();
  a.answer("x", false);
  a.answer("y", false);
  await a.sync();
  await b.sync();
  for (let i = 0; i < 3; i++) b.answer("x", true);
  await b.sync();
  await a.sync();
  assert.deepEqual(a.wrong, ["y"]);
});

test("cả hai cùng học khi mất mạng → gộp, hai máy giống nhau, không gửi vòng lặp", async () => {
  const [a, b, s] = await pair();
  a.online = b.online = false;
  a.answer("a", false);
  b.answer("b", false);
  assert.equal(await a.sync(), "offline");
  assert.equal(await b.sync(), "offline");
  assert.ok(a.dirty && b.dirty);
  a.online = b.online = true;
  for (const d of [a, b, a, b, a]) assert.equal(await d.sync(), "ok");
  assert.deepEqual(a.wrong, ["a", "b"]);
  assert.deepEqual(b.wrong, ["a", "b"]);
  assert.equal(s.pushes, 2);
});

test("máy khác ghi chen giữa lúc hỏi và lúc gửi (409) → tải về, gộp, gửi lại", async () => {
  const [a, b] = await pair();
  a.answer("a", false);
  b.answer("b", false);
  let once = true;
  a.beforePush = () => {
    if (once) once = false, a.server.push({ baseRev: 0, writeId: "b-chen", schema: SYNC_SCHEMA, data: codeB });
  };
  const codeB = await encode({ [KEYS.quizWrong]: b.read(KEYS.quizWrong)! });
  assert.equal(await a.sync(), "ok");
  assert.deepEqual(a.wrong, ["a", "b"]);
  assert.equal(a.server.row!.rev, 2);
});

for (const how of ["mất mạng sau khi BE ghi", "gửi lúc rời trang"])
  test(`một máy, ${how}: không gộp với chính nó, câu đã nhớ không quay lại`, async () => {
    const [a, , s] = await pair();
    a.answer("x", false);
    a.loseReply = true;
    if (how.startsWith("gửi")) await sendLeaving(a, "mai");
    else assert.equal(await a.sync(), "offline");
    assert.equal(s.row!.rev, 1);
    a.loseReply = false;
    for (let i = 0; i < 3; i++) a.answer("x", true);
    assert.deepEqual(a.wrong, []);
    assert.equal(await a.sync(), "ok");
    assert.deepEqual(a.wrong, []);
    assert.equal(s.row!.rev, 2);
    assert.ok(!a.dirty);
  });

test("hai lần gửi đều mất trả lời, lần đầu tới BE muộn: vẫn nhận ra của mình", async () => {
  const [a, , s] = await pair();
  const late: SyncBody[] = [];
  const push = a.push.bind(a);
  a.push = async (b) => (late.push(b), { ok: false, error: "network" });
  a.answer("x", false);
  await a.sync();
  for (let i = 0; i < 3; i++) a.answer("x", true);
  await a.sync();
  s.push(late[0]!);
  a.push = push;
  assert.equal(await a.sync(), "ok");
  assert.deepEqual(a.wrong, []);
});

test("học tiếp trong lúc đang đồng bộ: không mất câu nào", async () => {
  const [a, b] = await pair();
  b.answer("b", false);
  await b.sync();
  let once = true;
  a.beforePull = () => {
    if (once) once = false, a.answer("giữa-lúc-tải", false);
  };
  await a.sync();
  assert.deepEqual(a.wrong, ["b", "giữa-lúc-tải"]);
  a.answer("c", false);
  a.beforePull = () => {};
  once = true;
  a.beforePush = () => {
    if (once) once = false, a.answer("giữa-lúc-gửi", false);
  };
  await a.sync();
  assert.ok(a.dirty, "phần học lúc đang gửi vẫn được coi là chưa gửi");
  await a.sync();
  await b.sync();
  assert.deepEqual(b.wrong, ["b", "c", "giữa-lúc-gửi", "giữa-lúc-tải"]);
});

test("đăng xuất trong lúc đang tải: không ghi tiến độ vào máy đã dọn", async () => {
  const [a, b] = await pair();
  b.answer("b", false);
  await b.sync();
  a.beforePull = () => clearProgress(a, "mai");
  assert.equal(await a.sync(), "unlinked");
  assert.equal(a.store.size, 0);
});

test("dữ liệu hỏng từ BE, bản web cũ, bộ nhớ đầy: không đè máy, không gửi", async () => {
  const [a, , s] = await pair();
  a.answer("x", false);
  const before = a.read(KEYS.quizWrong);
  s.row = { rev: 7, writeId: "la", schema: SYNC_SCHEMA, data: "1g.hong" };
  assert.equal(await a.sync(), "bad-data");
  s.row = { rev: 7, writeId: "la", schema: SYNC_SCHEMA + 1, data: await encode({}) };
  assert.equal(await a.sync(), "outdated");
  s.row = { rev: 7, writeId: "la", schema: SYNC_SCHEMA, data: await encode({ [KEYS.lastLesson]: "vocabulary/9" }) };
  a.full = true;
  assert.equal(await a.sync(), "full");
  assert.equal(a.read(KEYS.quizWrong), before);
  assert.equal(a.read(KEYS.lastLesson), null);
  assert.equal(s.pushes, 0);
  a.full = false;
  assert.equal(await a.sync(), "ok");
  assert.deepEqual([a.wrong, a.read(KEYS.lastLesson)], [["x"], "vocabulary/9"]);
});

test("BE lùi về bản cũ (khôi phục database): gộp, không mất phần học sau đó", async () => {
  const [a, , s] = await pair();
  a.answer("x", false);
  await a.sync();
  const old = s.row;
  a.answer("y", false);
  await a.sync();
  s.row = old;
  assert.equal(await a.sync(), "ok");
  assert.deepEqual(a.wrong, ["x", "y"]);
  assert.ok(!a.dirty);
});

test("bản khôi phục từ dự phòng (rev tăng, mã lạ) được tải về", async () => {
  const [a, , s] = await pair();
  a.answer("x", false);
  await a.sync();
  s.row = { rev: 2, writeId: "restore-2", schema: SYNC_SCHEMA, data: await encode({ [KEYS.lastLesson]: "vocabulary/9" }) };
  await a.sync();
  assert.deepEqual([a.wrong, a.read(KEYS.lastLesson)], [[], "vocabulary/9"]);
});

test("rời trang: chỉ gửi khi có thay đổi và lần trước đã quá 60 giây", async () => {
  const [a, , s] = await pair();
  assert.equal(sendLeaving(a, "mai"), null);
  a.answer("x", false);
  assert.equal(sendLeaving(a, "hung"), null);
  await sendLeaving(a, "mai");
  assert.ok(!a.dirty && s.pushes === 1);
  a.answer("y", false);
  assert.equal(sendLeaving(a, "mai"), null);
  a.time += 60_000;
  assert.notEqual(sendLeaving(a, "mai"), null);
});

test("đăng nhập lần đầu: trống → tải về; có tiến độ → hỏi; của người khác → không gộp", async () => {
  const [a, , s] = await pair();
  a.answer("cũ", false);
  await a.sync();

  const fresh = new Device(s);
  fresh.store.set(KEYS.lastLesson, "vocabulary/2");
  assert.equal(linkPlan(fresh, "mai"), "replace");
  await link(fresh, "mai", "replace");
  assert.deepEqual(fresh.wrong, ["cũ"]);
  assert.equal(linkPlan(fresh, "mai"), "ready");

  for (const how of ["merge", "replace"] as const) {
    const d = new Device(s);
    d.answer("máy", false);
    assert.equal(linkPlan(d, "mai"), "ask-merge");
    await link(d, "mai", how);
    assert.deepEqual(d.wrong, how === "merge" ? ["cũ", "máy"] : ["cũ"]);
    assert.equal(d.dirty, how === "merge");
  }

  assert.equal(linkPlan(a, "hung"), "replace");
  a.answer("chưa-gửi", false);
  assert.equal(linkPlan(a, "hung"), "ask-replace");
});

test("tài khoản mới, máy chỉ có cài đặt → giữ cài đặt; mất mạng khi nối → chưa đụng gì", async () => {
  const d = new Device(new Server());
  d.store.set(KEYS.pitchShow, "0");
  d.online = false;
  assert.equal((await link(d, "mai", "replace")).status, "offline");
  assert.equal(readState(d), null);
  d.online = true;
  await link(d, "mai", "replace");
  assert.equal(d.read(KEYS.pitchShow), "0");
});

test("đăng xuất: xóa tiến độ của mình, giữ giao diện; tiến độ chưa thuộc tài khoản thì để nguyên", async () => {
  const [a] = await pair();
  a.answer("x", false);
  a.store.set(KEYS.theme, "dark");
  clearProgress(a, "hung");
  assert.deepEqual(a.wrong, ["x"]);
  clearProgress(a, "mai");
  assert.deepEqual([...a.store], [[KEYS.theme, "dark"]]);
});
