// Tiến độ một game trong bộ nhớ trang ↔ localStorage. Ghi = đọc lại bản mới nhất rồi mới áp thay đổi, vì tab khác hoặc
// đồng bộ (plan/tai-khoan Q4) có thể vừa ghi: tab game mở lâu không đè mất sao của máy khác, không ghi lại tiến độ của
// người đã đăng xuất. localStorage bị chặn → chạy bằng bản trong bộ nhớ như cũ.
import { readString, writeString } from "../../storage.ts";

export interface ProgressStore<T> {
  /** Bản hiện tại; `initial` = lựa chọn từ URL, chưa ghi vào máy. */
  start(initial: Partial<T>): T;
  update(change: (latest: T) => T): T;
  /** Đọc lại nếu nơi khác đã ghi. */
  refresh(): T;
}

export function progressStore<T extends object>(key: string, parse: (raw: string | null) => T, { read, write } = { read: readString, write: writeString }): ProgressStore<T> {
  let raw = read(key);
  let value = parse(raw);
  let unsaved: Partial<T> = {};
  const refresh = (): T => {
    const now = read(key);
    if (now !== raw) {
      raw = now;
      value = { ...parse(now), ...unsaved };
    }
    return value;
  };
  return {
    refresh,
    start(initial) {
      unsaved = initial;
      return (value = { ...value, ...initial });
    },
    update(change) {
      value = change(refresh());
      unsaved = {};
      write(key, JSON.stringify(value));
      raw = read(key);
      return value;
    },
  };
}
