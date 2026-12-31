// Hộp hỏi khi tiến độ trên máy chưa thuộc người vừa đăng nhập, và thanh báo trang đã cũ (plan/tai-khoan Q4).
import { SYNC_TEXT as T } from "../account-text";
import type { Summary } from "./data";

export type LinkAnswer = "merge" | "replace" | "logout" | "later";

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = text;
  return e;
}
const PRIMARY = "min-h-11 rounded-md bg-primary px-5 font-medium text-on-primary hover:bg-primary-strong";
const OUTLINE = "min-h-11 rounded-md border border-line-strong px-5 font-medium text-ink hover:border-primary";

/** Esc = để sau: chưa đụng gì, trang mở sau hỏi lại. */
export function askLink(plan: "ask-merge" | "ask-replace", have: Summary): Promise<LinkAnswer> {
  const box = make("dialog", "m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-5 text-ink backdrop:bg-scrim");
  box.setAttribute("aria-labelledby", "sync-title");
  box.dataset.sync = plan;
  const title = make("h2", "text-lg font-bold", plan === "ask-merge" ? T.mergeTitle : T.replaceTitle);
  title.id = "sync-title";
  const list = make("p", "mt-3 rounded-md bg-surface-sunken p-3", T.have(have));
  const body = make("p", "mt-3", plan === "ask-merge" ? T.mergeBody : T.replaceBody);
  const buttons = make("div", "mt-5 flex flex-wrap gap-3");
  const options: [LinkAnswer, string][] = plan === "ask-merge" ? [["merge", T.merge], ["replace", T.skip]] : [["logout", T.replaceLogout], ["replace", T.replace]];
  box.append(title, list, body, buttons);
  document.body.append(box);
  return new Promise((resolve) => {
    let answer: LinkAnswer = "later";
    options.forEach(([value, label], i) => {
      const b = make("button", i === 0 ? PRIMARY : OUTLINE, label);
      b.type = "button";
      b.addEventListener("click", () => {
        answer = value;
        box.close();
      });
      buttons.append(b);
    });
    box.addEventListener("close", () => {
      box.remove();
      resolve(answer);
    });
    box.showModal();
  });
}

export function showOutdated(): void {
  if (document.querySelector("[data-sync-outdated]")) return;
  const bar = make("div", "fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md flex-wrap items-center justify-between gap-3 rounded-lg border border-line-strong bg-surface p-4 text-ink shadow-lg");
  bar.setAttribute("role", "status");
  bar.dataset.syncOutdated = "";
  const b = make("button", PRIMARY, T.reload);
  b.type = "button";
  b.addEventListener("click", () => location.reload());
  bar.append(make("p", "", T.outdated), b);
  document.body.append(bar);
}
