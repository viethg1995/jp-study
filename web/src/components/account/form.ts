// Phần chung của các form tài khoản: bật form khi script sẵn sàng, báo lỗi từng ô, trạng thái đang gửi, mã khôi phục.
import { ACCOUNT_TEXT as T, FIELD_ERRORS, PASSWORD_PROBLEMS } from "../../lib/account-text";
import { formatRecoveryCode, isReservedName, normalizeUsername, USERNAME_RE } from "../../lib/api/contract";
import { passwordProblem } from "../../lib/password";

type Turnstile = { reset(): void };

export class AccountForm {
  readonly form: HTMLFormElement;
  private readonly button: HTMLButtonElement;
  private readonly message: HTMLElement;

  /** `submit` trả về câu báo lỗi chung, hoặc null khi xong. Đang chạy thì bấm lại không có tác dụng. */
  constructor(form: HTMLFormElement, submit: () => Promise<string | null>) {
    this.form = form;
    this.button = form.querySelector<HTMLButtonElement>("[type=submit]")!;
    this.message = form.querySelector<HTMLElement>("[data-form-error]")!;
    for (const b of form.querySelectorAll<HTMLButtonElement>("[data-reveal]")) b.addEventListener("click", () => this.reveal(b));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!this.button.disabled) void this.run(submit);
    });
    this.button.disabled = false;
  }

  private async run(submit: () => Promise<string | null>): Promise<void> {
    this.message.textContent = "";
    for (const f of this.form.querySelectorAll<HTMLElement>("[data-field]")) this.setError(f, null);
    this.button.disabled = true;
    this.button.textContent = T.busy;
    try {
      this.message.textContent = (await submit()) ?? "";
    } finally {
      this.button.disabled = false;
      this.button.textContent = this.button.dataset.label ?? "";
      (window as unknown as { turnstile?: Turnstile }).turnstile?.reset(); // token Turnstile chỉ dùng được một lần
    }
  }

  private reveal(b: HTMLButtonElement): void {
    const input = document.getElementById(b.getAttribute("aria-controls")!) as HTMLInputElement;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    b.toggleAttribute("data-shown", show); // đổi hình con mắt (Field.astro)
    b.title = show ? T.hidePassword : T.showPassword;
    b.setAttribute("aria-label", b.title);
  }

  private setError(field: HTMLElement, text: string | null): void {
    const p = field.querySelector<HTMLElement>("[data-error]")!;
    p.textContent = text ?? "";
    p.hidden = text === null;
    const input = field.querySelector("input")!;
    if (text === null) input.removeAttribute("aria-invalid");
    else input.setAttribute("aria-invalid", "true");
  }

  input = (name: string): HTMLInputElement => this.form.elements.namedItem(name) as HTMLInputElement;
  value = (name: string): string => this.input(name).value;
  captcha(): string | undefined {
    const t = new FormData(this.form).get("cf-turnstile-response");
    return typeof t === "string" && t !== "" ? t : undefined;
  }

  /** Hiện lỗi dưới từng ô, đưa con trỏ tới ô sai đầu tiên. true = không có lỗi. */
  check(errors: Record<string, string | null>): boolean {
    let first: HTMLInputElement | null = null;
    for (const [name, text] of Object.entries(errors)) {
      this.setError(this.form.querySelector<HTMLElement>(`[data-field="${name}"]`)!, text);
      if (text !== null) first ??= this.input(name);
    }
    first?.focus();
    return first === null;
  }

  username = (): string => normalizeUsername(this.value("username"));
}

export const required = (v: string): string | null => (v === "" ? FIELD_ERRORS.required : null);
export const usernameError = (u: string): string | null =>
  !USERNAME_RE.test(u) ? FIELD_ERRORS.username : isReservedName(u) ? FIELD_ERRORS.usernameReserved : null;
export function newPasswordError(password: string, username: string): string | null {
  const p = passwordProblem(password, username);
  return p && PASSWORD_PROBLEMS[p];
}

/** Hiện mã khôi phục, chờ tới khi người dùng bấm "Tôi đã lưu mã". */
export function showRecoveryCode(code: string): Promise<void> {
  const panel = document.querySelector<HTMLElement>("[data-code-panel]")!;
  const get = (name: string): HTMLElement => panel.querySelector<HTMLElement>(`[${name}]`)!;
  const shown = formatRecoveryCode(code);
  get("data-code").textContent = shown;
  get("data-code-status").textContent = "";
  get("data-code-copy").onclick = async () => {
    let done = false;
    try {
      await navigator.clipboard.writeText(shown);
      done = true;
    } catch {
      /* trình duyệt trong ứng dụng hay chặn clipboard */
    }
    get("data-code-status").textContent = done ? T.codeCopied : T.codeCopyFailed;
  };
  panel.hidden = false;
  document.getElementById("code-title")!.focus();
  return new Promise((resolve) => {
    get("data-code-done").onclick = () => {
      get("data-code").textContent = "";
      panel.hidden = true;
      resolve();
    };
  });
}
