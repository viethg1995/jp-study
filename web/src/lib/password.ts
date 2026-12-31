// Mật khẩu ở trình duyệt (plan/tai-khoan Q2): kiểm tra độ mạnh, băm nặng trước khi gửi. BE không bao giờ thấy mật khẩu gốc.
import { PBKDF2_ITERATIONS, passwordSalt } from "./api/contract";

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

// Mật khẩu ≥ 8 ký tự hay gặp nhất (quốc tế + kiểu Việt), viết thường. Dãy lặp và dãy số liền nhau bắt bằng luật bên dưới.
const COMMON = new Set(
  `password password1 password12 password123 passw0rd p@ssw0rd qwertyui qwertyuiop qwerty12 qwerty123 qwerty1234 1q2w3e4r 1q2w3e4r5t 1qaz2wsx
  zaq12wsx asdfghjk asdfghjkl zxcvbnm1 abcd1234 abc12345 abc123456 abcdefgh a1234567 a12345678 a123456789 aa123456 aa12345678 iloveyou iloveyou1
  sunshine princess football baseball superman starwars trustno1 welcome1 letmein1 admin123 admin1234 administrator changeme computer internet
  matkhau1 matkhau123 matkhau12 matkhau1234 anhyeuem anhyeuem1 anhyeuem123 emyeuanh emyeuanh1 yeuemnhieu anhnhoem khongbiet khongcogi khongcopass
  vietnam1 vietnam123 vietnamvodich nguyenvan hanoi123 saigon123 tiengnhat nihongo1 nihongo123 minnanonihongo 12341234 11223344 12121212 123123123
  123qweasd qwe12345 147258369 987654321 88888888 66668888 68686868 79797979`.split(/\s+/),
);

export type PasswordProblem = "short" | "long" | "common" | "same";

/** null = dùng được. */
export function passwordProblem(password: string, username: string): PasswordProblem | null {
  const length = [...password].length;
  if (length < PASSWORD_MIN) return "short";
  if (length > PASSWORD_MAX) return "long";
  const p = password.toLowerCase();
  if (p === username.toLowerCase()) return "same";
  if (COMMON.has(p) || new Set(p).size <= 2 || "01234567890123456789".includes(p) || "98765432109876543210".includes(p)) return "common";
  return null;
}

/**
 * Băm nặng: PBKDF2-SHA256, muối theo tên đăng nhập. NFC trước khi băm: cùng một chữ có dấu gõ trên hai máy có thể ra
 * hai dãy mã khác nhau. Cần HTTPS hoặc localhost (crypto.subtle).
 */
export async function makeProof(username: string, password: string): Promise<string> {
  const bytes = (s: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(s);
  const key = await crypto.subtle.importKey("raw", bytes(password.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(passwordSalt(username)), iterations: PBKDF2_ITERATIONS }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
