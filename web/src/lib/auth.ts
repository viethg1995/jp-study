// Trạng thái đăng nhập trên máy này: key jp:auth = {"v":1,"token":JWT,"me":hồ sơ,"checked":giây} (plan/tai-khoan Q2).
// Trang học không được chờ hay phụ thuộc file này: không có tài khoản, BE lỗi → mọi thứ chạy như cũ.
import { call, type CallResult } from "./api/client";
import type { Me, MeResponse, Session } from "./api/contract";
import { KEYS, readString, removeKey, tryWriteString } from "./storage";

export interface Auth {
  v: 1;
  token: string;
  me: Me;
  /** Lần cuối hỏi BE token còn dùng được không (giây). */
  checked: number;
}

/** Hỏi lại BE tối đa một lần mỗi ngày: cập nhật hồ sơ, đổi token sắp hết hạn, phát hiện đã bị đăng xuất từ máy khác. */
const RECHECK_SECONDS = 86_400;
/** Phát trên document khi đăng nhập / đăng xuất / đổi hồ sơ ở tab này (tab khác: sự kiện storage). */
export const AUTH_EVENT = "auth:change";

const text = (x: unknown): x is string => typeof x === "string" && x !== "";
const textOrNull = (x: unknown): x is string | null => x === null || typeof x === "string";

/** Chuỗi đã lưu → trạng thái; thiếu, hỏng, sai phiên bản → null (coi như chưa đăng nhập). */
export function parseAuth(raw: string | null): Auth | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<Auth> | null;
    const me = d?.me as Partial<Me> | undefined;
    if (d?.v !== 1 || !text(d.token) || typeof d.checked !== "number" || !me) return null;
    if (!text(me.username) || !text(me.nickname) || !text(me.avatar) || !textOrNull(me.fullName) || !textOrNull(me.nameJa) || typeof me.isPublic !== "boolean") return null;
    const { username, nickname, avatar, fullName, nameJa, isPublic } = me as Me;
    return { v: 1, token: d.token, checked: d.checked, me: { username, nickname, avatar, fullName, nameJa, isPublic } };
  } catch {
    return null;
  }
}

export const getAuth = (): Auth | null => parseAuth(readString(KEYS.auth));
const changed = (): boolean => document.dispatchEvent(new CustomEvent(AUTH_EVENT));

/** false = trình duyệt không cho lưu → không giữ đăng nhập được, phải báo người dùng. */
export function saveSession({ token, me }: Session): boolean {
  const auth: Auth = { v: 1, token, me, checked: Math.floor(Date.now() / 1000) };
  const saved = tryWriteString(KEYS.auth, JSON.stringify(auth));
  changed();
  return saved;
}

/** Hồ sơ vừa đổi trên BE → ghi lại ở máy này; đã đăng xuất hoặc đổi người ở tab khác → bỏ qua. */
export function saveMe(me: Me): void {
  const auth = getAuth();
  if (auth?.me.username === me.username) saveSession({ token: auth.token, me });
}

export function signOut(): void {
  removeKey(KEYS.auth);
  changed();
}

/** Gọi API cần đăng nhập. BE từ chối token → bỏ đăng nhập ở máy này, trừ khi tab khác vừa lưu token mới. */
export async function callAuthed<T extends object = object>(method: Parameters<typeof call>[0], path: string, body?: object, { keepalive = false } = {}): Promise<CallResult<T>> {
  const token = getAuth()?.token;
  if (!token) return { ok: false, error: "unauthorized" };
  const res = await call<T>(method, path, { token, keepalive, ...(body ? { body } : {}) });
  if (!res.ok && res.error === "unauthorized" && getAuth()?.token === token) signOut();
  return res;
}

/** Chạy nền khi mở trang; `maxAge` 0 = hỏi ngay (trang tài khoản). Lỗi mạng → bỏ qua, thử lại ở trang sau. */
export async function recheck(maxAge = RECHECK_SECONDS): Promise<void> {
  const auth = getAuth();
  if (!auth || Math.floor(Date.now() / 1000) - auth.checked < maxAge) return;
  const res = await callAuthed<MeResponse>("GET", "/me");
  if (res.ok && getAuth()?.token === auth.token) saveSession({ token: res.token ?? auth.token, me: res.me });
}
