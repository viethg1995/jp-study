// Mở trang tài khoản: có BE thì hiện nội dung, không thì báo chưa mở; chuyển trang theo trạng thái đăng nhập.
import { apiUrl } from "../../lib/api/client";
import { getAuth } from "../../lib/auth";

const root = document.querySelector<HTMLElement>("[data-account-page]")!;
export const goTo = (path: string): void => location.replace(`${root.dataset.base ?? "/"}${path}`);

/** `need`: trang cho người chưa đăng nhập ("guest") hay đã đăng nhập ("user"). false = không chạy tiếp. */
export function openPage(need: "guest" | "user"): boolean {
  if (!apiUrl()) {
    root.querySelector<HTMLElement>("[data-closed]")!.hidden = false;
    return false;
  }
  const signedIn = getAuth() !== null;
  if (need === "guest" && signedIn) return goTo("account/"), false;
  if (need === "user" && !signedIn) return goTo("login/"), false;
  root.querySelector<HTMLElement>("[data-open]")!.hidden = false;
  return true;
}
