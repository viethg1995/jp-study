// Máy trạng thái đồng bộ (plan/tai-khoan Q4). Không đụng DOM hay mạng trực tiếp: mọi thứ qua SyncIO → test được bằng Node.
//   máy không đổi, BE mới hơn → lấy bản BE · máy đổi, BE không mới hơn → gửi · cả hai cùng đổi → gộp rồi gửi
// "Máy có đổi" = dấu vân tay tiến độ khác lần đồng bộ cuối (không dùng cờ: tab bản cũ, ghi từ tab khác đều không lọt).
// Sau MỖI lần chờ phải đọc lại trạng thái và tiến độ: người dùng có thể vừa học tiếp, đăng xuất, đổi tài khoản.
import { type CallResult } from "../api/client.ts";
import { MAX_STATE, type SyncBody, type SyncSaved, type SyncState } from "../api/contract.ts";
import { KEYS } from "../storage.ts";
import { decode, encode, encodePlain } from "./code.ts";
import { applyWrites, type Data, fingerprint, hasProgress, planMerge, planReplace, snapshot, type StorageIO, summarize, SYNC_SCHEMA, SYNCED } from "./data.ts";

export interface LocalState {
  v: 1;
  /** Chủ của tiến độ trên máy này; giữ cả khi hết phiên đăng nhập. */
  user: string;
  rev: number;
  /** Dấu vân tay của bản `rev`. */
  hash: string;
  /** Các lần gửi chưa biết kết quả: BE đang giữ đúng một trong số này → bản đó là của chính máy này, không gộp. */
  pending: { id: string; hash: string }[];
  /** Lần gửi / lần hỏi BE gần nhất (giây). */
  sent: number;
  checked: number;
  /** Lần cuối tiến độ trên máy bị thay bằng bản tải về (ms) → tab khác biết để đọc lại. */
  applied: number;
}

export interface SyncIO extends StorageIO {
  /** ms */
  now(): number;
  newId(): string;
  pull(have: number): Promise<CallResult<SyncState>>;
  push(body: SyncBody, leaving: boolean): Promise<CallResult<SyncSaved>>;
}

/** ok · unlinked: chưa đăng nhập đúng chủ của tiến độ · offline: mạng / BE lỗi · outdated: trang cũ, phải tải lại ·
 *  bad-data: bản trên BE không đọc được · full: trình duyệt không ghi được · too-big */
export type SyncStatus = "ok" | "unlinked" | "offline" | "outdated" | "bad-data" | "full" | "too-big";
export interface SyncResult {
  status: SyncStatus;
  /** Tiến độ trên máy vừa đổi → trang đang mở cần đọc lại. */
  applied: boolean;
}

const MAX_PENDING = 5;
const MAX_ROUNDS = 4;
/** Gói gửi lúc rời trang: fetch keepalive giới hạn 64 KB cả yêu cầu. */
const MAX_LEAVING = 60_000;
export const SEND_GAP = 60;

const text = (x: unknown): x is string => typeof x === "string" && x !== "";
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function parseState(raw: string | null): LocalState | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<LocalState> | null;
    if (d?.v !== 1 || !text(d.user) || !num(d.rev) || !text(d.hash) || !num(d.sent) || !num(d.checked) || !num(d.applied) || !Array.isArray(d.pending)) return null;
    const pending = d.pending.filter((p) => text(p?.id) && text(p.hash)).map(({ id, hash }) => ({ id, hash }));
    return { v: 1, user: d.user, rev: d.rev, hash: d.hash, pending, sent: d.sent, checked: d.checked, applied: d.applied };
  } catch {
    return null;
  }
}

export const readState = (io: StorageIO): LocalState | null => parseState(io.read(KEYS.sync));
const saveState = (io: StorageIO, st: LocalState): boolean => io.write(KEYS.sync, JSON.stringify(st));
const seconds = (io: SyncIO): number => Math.floor(io.now() / 1000);
const mine = (io: StorageIO, user: string): LocalState | null => {
  const st = readState(io);
  return st?.user === user ? st : null;
};
const localHash = (io: StorageIO): string => fingerprint(snapshot(io.read));

/** Có thay đổi chưa gửi. */
export const isDirty = (io: StorageIO, st: LocalState): boolean => localHash(io) !== st.hash;

const failed = (error: string): SyncStatus => (error === "client_outdated" ? "outdated" : error === "unauthorized" ? "unlinked" : "offline");

/** Dữ liệu trong trả lời của BE; rev 0 = tài khoản chưa có gì. */
const unpack = async (r: SyncState): Promise<Data | null> => (r.data === null ? (r.rev === 0 ? {} : null) : decode(r.data));

/** Đồng bộ một lượt, cả hai chiều. */
export async function syncOnce(io: SyncIO, user: string): Promise<SyncResult> {
  let applied = false;
  const done = (status: SyncStatus): SyncResult => ({ status, applied });

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let st = mine(io, user);
    if (!st) return done("unlinked");
    const remote = await io.pull(st.rev);
    if (!remote.ok) return done(failed(remote.error));
    if (remote.schema > SYNC_SCHEMA) return done("outdated");
    const data = remote.rev === st.rev ? null : await unpack(remote);

    const asked = st.rev;
    st = mine(io, user);
    if (!st) return done("unlinked");
    if (st.rev !== asked) continue; // tab khác vừa đồng bộ xong

    if (remote.rev !== st.rev) {
      const own = st.pending.find((p) => p.id === remote.writeId);
      if (own && remote.rev > st.rev) st = { ...st, hash: own.hash };
      else {
        if (!data) return done("bad-data");
        // BE lùi lại (khôi phục cả database) → gộp, không để bản cũ xóa phần học sau đó
        const writes = !isDirty(io, st) && remote.rev > st.rev ? planReplace(data, io.read) : planMerge(data, io.read);
        if (!applyWrites(writes, io)) return done("full");
        if (writes.length > 0) {
          applied = true;
          st = { ...st, applied: io.now() };
        }
        st = { ...st, hash: fingerprint(data) };
      }
      st = { ...st, rev: remote.rev, pending: [] };
    }
    st = { ...st, checked: seconds(io) };
    if (!saveState(io, st)) return done("full");

    const now = snapshot(io.read);
    const hash = fingerprint(now);
    if (hash === st.hash) return done("ok");
    const code = await encode(now);
    if (code.length > MAX_STATE) return done("too-big");
    const base = st.rev;
    st = mine(io, user);
    if (!st) return done("unlinked");
    if (st.rev !== base) continue;
    const res = await send(io, user, st, code, hash, false);
    if (res !== "conflict") return done(res);
  }
  return done("offline"); // máy khác ghi liên tục: để lần sau
}

/** Ghi lần gửi vào máy TRƯỚC khi gửi: trang đóng mất trước khi có trả lời thì lần sau vẫn nhận ra. */
async function send(io: SyncIO, user: string, st: LocalState, code: string, hash: string, leaving: boolean): Promise<SyncStatus | "conflict"> {
  const id = io.newId();
  if (!saveState(io, { ...st, pending: [...st.pending, { id, hash }].slice(-MAX_PENDING), sent: seconds(io) })) return "full";
  const res = await io.push({ baseRev: st.rev, writeId: id, schema: SYNC_SCHEMA, data: code }, leaving);
  if (!res.ok) return res.error === "conflict" ? "conflict" : failed(res.error);
  const after = mine(io, user);
  if (!after) return "unlinked";
  if (after.rev < res.rev && !saveState(io, { ...after, rev: res.rev, hash, pending: [] })) return "full";
  return "ok";
}

/** Rời trang: gửi nốt nếu lần gửi trước đã đủ lâu. Phần trước khi gửi chạy đồng bộ, không chờ gì. */
export function sendLeaving(io: SyncIO, user: string): Promise<unknown> | null {
  const st = mine(io, user);
  if (!st || seconds(io) - st.sent < SEND_GAP) return null;
  const now = snapshot(io.read);
  const hash = fingerprint(now);
  if (hash === st.hash) return null;
  const code = encodePlain(now);
  return code.length > MAX_LEAVING ? null : send(io, user, st, code, hash, true);
}

/** Tiến độ trên máy với người vừa đăng nhập:
 *  ready: đã là của họ · replace: thay được ngay, không mất gì · ask-merge: chưa của ai, hỏi gộp hay bỏ ·
 *  ask-replace: của tài khoản khác và còn phần chưa gửi, hỏi trước khi thay */
export type LinkPlan = "ready" | "replace" | "ask-merge" | "ask-replace";
export function linkPlan(io: StorageIO, user: string): LinkPlan {
  const st = readState(io);
  if (st?.user === user) return "ready";
  if (st) return isDirty(io, st) ? "ask-replace" : "replace";
  return hasProgress(summarize(io.read)) ? "ask-merge" : "replace";
}

/** Nối máy với tài khoản; sau đó gọi syncOnce để gửi phần gộp. */
export async function link(io: SyncIO, user: string, how: "merge" | "replace"): Promise<SyncResult> {
  const before = io.read(KEYS.sync);
  const remote = await io.pull(0);
  if (!remote.ok) return { status: failed(remote.error), applied: false };
  if (remote.schema > SYNC_SCHEMA) return { status: "outdated", applied: false };
  const data = await unpack(remote);
  if (!data) return { status: "bad-data", applied: false };
  if (io.read(KEYS.sync) !== before) return { status: "offline", applied: false }; // tab khác vừa nối

  // Tài khoản mới tinh và máy chỉ có cài đặt → giữ cài đặt
  const keep = how === "merge" || (remote.rev === 0 && !before && !hasProgress(summarize(io.read)));
  const writes = keep ? planMerge(data, io.read) : planReplace(data, io.read);
  if (!applyWrites(writes, io)) return { status: "full", applied: false };
  const st: LocalState = { v: 1, user, rev: remote.rev, hash: fingerprint(data), pending: [], sent: 0, checked: seconds(io), applied: io.now() };
  return { status: saveState(io, st) ? "ok" : "full", applied: writes.length > 0 };
}

/** Đăng xuất (D14): xóa tiến độ của người này khỏi máy. Tiến độ chưa thuộc về họ thì để nguyên. */
export function clearProgress(io: StorageIO, user: string): void {
  if (!mine(io, user)) return;
  for (const key of Object.keys(SYNCED)) io.remove(key);
  io.remove(KEYS.sync);
}
