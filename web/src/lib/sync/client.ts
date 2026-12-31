// Đồng bộ chạy nền trên mọi trang khi đã đăng nhập (plan/tai-khoan Q4). Sidebar.astro tải file này bằng import() nên người
// không có tài khoản không phải tải. Luật nằm ở engine.ts; ở đây chỉ có hẹn giờ, khóa giữa các tab, nối với trang.
import { SYNC_TEXT as T } from "../account-text";
import type { SyncSaved, SyncState } from "../api/contract";
import { callAuthed, getAuth, signOut } from "../auth";
import { announceReplaced } from "../progress-event";
import { KEYS, readString, removeKey, tryWriteString, watchWrites } from "../storage";
import { isSynced, summarize } from "./data";
import { askLink, showOutdated } from "./dialog";
import { clearProgress, isDirty, link, linkPlan, parseState, readState, SEND_GAP, sendLeaving, type SyncIO, syncOnce, type SyncResult, type SyncStatus } from "./engine";

/** Gửi sau bấy nhiêu giây không có thay đổi mới. */
const IDLE = 30;
/** Hỏi BE có bản mới không, tối đa một lần mỗi 5 phút. */
const CHECK_GAP = 300;
const MAX_RETRY = 600;

const io: SyncIO = {
  read: readString,
  write: tryWriteString,
  remove: removeKey,
  now: () => Date.now(),
  newId: () => crypto.randomUUID(),
  pull: (have) => callAuthed<SyncState>("GET", `/sync?have=${have}`),
  push: (body, leaving) => callAuthed<SyncSaved>("PUT", "/sync", body, { keepalive: leaving }),
};
const user = (): string | null => getAuth()?.me.username ?? null;
const nowSeconds = (): number => Math.floor(Date.now() / 1000);

let timer = 0;
let failures = 0;
let stopped = false; // trang cũ: không đồng bộ nữa tới khi tải lại
let asking = false;
let running: Promise<SyncResult> | null = null;

function schedule(seconds: number): void {
  clearTimeout(timer);
  if (!stopped) timer = window.setTimeout(() => void run(), Math.max(0, seconds) * 1000);
}
/** Có thay đổi: chờ yên 30 giây, cách lần gửi trước ít nhất 60 giây; đang lỗi mạng thì theo nhịp thử lại. */
function scheduleSend(): void {
  const st = readState(io);
  if (st && failures === 0) schedule(Math.max(IDLE, st.sent + SEND_GAP - nowSeconds()));
}

/** Một lúc chỉ một tab đồng bộ. `wait` = chờ tab kia xong; không chờ thì trả null. */
async function exclusive(wait: boolean, fn: () => Promise<SyncResult>): Promise<SyncResult | null> {
  if (!navigator.locks) return fn();
  return navigator.locks.request("jp-sync", { ifAvailable: !wait }, (lock) => (lock ? fn() : null));
}

async function run(wait = false): Promise<SyncStatus> {
  const name = user();
  if (!name || stopped) return stopped ? "outdated" : "unlinked";
  clearTimeout(timer);
  if (running) {
    const first = await running;
    if (!wait) return first.status;
  }
  const work = exclusive(wait, () => syncOnce(io, name)).then((r) => r ?? ({ status: "busy", applied: false } as const));
  running = work.then((r) => (r.status === "busy" ? { status: "ok", applied: false } : r));
  const r = await work.finally(() => (running = null));
  if (r.applied) announceReplaced();
  if (r.status === "busy") {
    schedule(5);
    return "ok";
  }
  if (r.status === "outdated") {
    stopped = true;
    showOutdated();
  } else if (r.status === "offline") {
    schedule(Math.min(MAX_RETRY, 60 * 2 ** failures++));
  } else {
    failures = 0;
    const st = readState(io);
    if (r.status === "ok" && st && isDirty(io, st)) scheduleSend();
  }
  return r.status;
}

/** Máy chưa nối với người đang đăng nhập → nối, hỏi trước khi có gì bị mất. false = chưa nối được. */
async function ensureLinked(): Promise<boolean> {
  const name = user();
  if (!name) return false;
  const plan = linkPlan(io, name);
  if (plan === "ready") return true;
  let how: "merge" | "replace" = "replace";
  if (plan !== "replace") {
    if (asking) return false;
    asking = true;
    const answer = await askLink(plan, summarize(io.read)).finally(() => (asking = false));
    if (answer === "logout") return signOut(), false;
    if (answer === "later") return false;
    how = answer;
    if (user() !== name || linkPlan(io, name) !== plan) return false; // tab khác đã đổi trong lúc hỏi
  }
  const r = await exclusive(true, async () => (linkPlan(io, name) === "ready" ? { status: "ok", applied: false } : link(io, name, how)));
  if (r?.applied) announceReplaced();
  if (r?.status === "outdated") {
    stopped = true;
    showOutdated();
  }
  return r?.status === "ok";
}

let started = false;
/** Gọi một lần mỗi trang. */
export async function start(): Promise<void> {
  if (started) return;
  started = true;
  // Đăng xuất hoặc đổi người ở tab khác → tải lại, không giữ tiến độ người trước trong bộ nhớ
  addEventListener("storage", (e) => {
    if (e.key !== KEYS.sync) return;
    const was = parseState(e.oldValue)?.user;
    if (parseState(e.newValue)?.user !== was && (was !== undefined || asking)) location.reload();
  });
  watchWrites((key) => {
    if (isSynced(key)) scheduleSend();
  });
  addEventListener("online", () => {
    failures = 0;
    void wake();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") return void wake();
    const name = user();
    if (name && !running && !stopped) void sendLeaving(io, name);
  });
  await wake();
}

/** Mở trang hoặc quay lại tab: hỏi BE nếu đã lâu, gửi phần còn sót từ trang trước. */
async function wake(): Promise<void> {
  if (!user() || stopped || !(await ensureLinked())) return;
  const st = readState(io);
  if (!st) return;
  const now = nowSeconds();
  const dirty = isDirty(io, st);
  if (now - st.checked >= CHECK_GAP || (dirty && now - st.sent >= SEND_GAP)) await run();
  else if (dirty) scheduleSend();
}

/** Nút "Đồng bộ ngay" và trước khi đăng xuất. */
export async function syncNow(): Promise<SyncStatus> {
  if (stopped) return "outdated";
  return (await ensureLinked()) ? run(true) : "unlinked";
}

export interface SyncView {
  linked: boolean;
  dirty: boolean;
  /** Giây; lần cuối hỏi được BE. */
  checked: number;
}
export function syncView(): SyncView {
  const st = readState(io);
  return st && st.user === user() ? { linked: true, dirty: isDirty(io, st), checked: st.checked } : { linked: false, dirty: false, checked: 0 };
}

/** Gửi nốt trước khi đăng xuất. false = còn phần chưa gửi được, sẽ mất nếu đăng xuất. */
export async function flush(): Promise<boolean> {
  if (!syncView().linked) return true; // tiến độ trên máy không thuộc người này: đăng xuất không xóa
  await run(true);
  return !syncView().dirty;
}
/** Xóa tiến độ của người đang đăng nhập khỏi máy, rồi đăng xuất. */
export function leave(): void {
  const name = user();
  clearTimeout(timer);
  if (name) clearProgress(io, name);
  signOut();
}
/** Tài khoản đã xóa: tiến độ ở lại máy, không thuộc ai. */
export const forget = (): void => removeKey(KEYS.sync);

export const statusText = (s: SyncStatus): string => T.status[s];
