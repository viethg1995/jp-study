// Tiến độ trên máy vừa bị thay bằng bản của máy khác (đồng bộ, plan/tai-khoan Q4) → trang đang hiện tiến độ đọc lại.
import { KEYS } from "./storage.ts";

const EVENT = "progress:replaced";
export const announceReplaced = (): boolean => document.dispatchEvent(new Event(EVENT));

const appliedAt = (raw: string | null): unknown => {
  try {
    return (JSON.parse(raw ?? "null") as { applied?: unknown } | null)?.applied;
  } catch {
    return undefined;
  }
};
/** Gọi `fn` khi tab này hoặc tab khác vừa áp bản tải về. */
export function onReplaced(fn: () => void): void {
  document.addEventListener(EVENT, fn);
  addEventListener("storage", (e) => {
    if (e.key === KEYS.sync && e.newValue !== null && appliedAt(e.newValue) !== appliedAt(e.oldValue)) fn();
  });
}
