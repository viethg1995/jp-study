// Mật mã của BE, chỉ dùng Web Crypto (có trong Workers và Node). Hàm thuần: khóa truyền vào.
import { RECOVERY_ALPHABET, RECOVERY_LENGTH } from "./contract.ts";

const encoder = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64url(s: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    return Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

const hmacKey = (secret: string, usage: "sign" | "verify"): Promise<CryptoKey> =>
  crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);

export async function hmac(secret: string, message: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(secret, "sign"), encoder.encode(message))));
}

/** So hai chuỗi băm cùng độ dài trong thời gian không phụ thuộc vị trí khác nhau. */
export function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Tiền tố tách mục đích: băm của mật khẩu không bao giờ dùng được như băm của mã khôi phục.
export const hashProof = (key: string, salt: string, proof: string): Promise<string> => hmac(key, `pw|${salt}|${proof}`);
export const hashRecovery = (key: string, username: string, code: string): Promise<string> => hmac(key, `rc|${username}|${code}`);

export const randomSalt = (): string => base64url(crypto.getRandomValues(new Uint8Array(16)));
/** 32 ký tự trong bảng → 5 bit cuối của mỗi byte, phân bố đều. */
export const randomRecoveryCode = (): string =>
  [...crypto.getRandomValues(new Uint8Array(RECOVERY_LENGTH))].map((b) => RECOVERY_ALPHABET[b & 31]).join("");

// ---------------------------------------------------------------- JWT (HS256)

export interface Claims {
  /** id người dùng */
  sub: number;
  /** users.token_version lúc cấp */
  tv: number;
  iat: number;
  exp: number;
}
const HEADER = base64url(encoder.encode('{"alg":"HS256","typ":"JWT"}'));

export async function signToken(key: string, claims: Claims): Promise<string> {
  const body = `${HEADER}.${base64url(encoder.encode(JSON.stringify({ ...claims, sub: String(claims.sub) })))}`;
  return `${body}.${await hmac(key, body)}`;
}

/** Token hợp lệ và còn hạn → nội dung; còn lại → null. Phần đầu phải đúng y nguyên HEADER → không nhận thuật toán khác. */
export async function verifyToken(key: string, token: string, now: number): Promise<Claims | null> {
  const [header, payload, signature, extra] = token.split(".");
  if (header !== HEADER || !payload || !signature || extra !== undefined) return null;
  const sig = fromBase64url(signature);
  if (!sig || !(await crypto.subtle.verify("HMAC", await hmacKey(key, "verify"), sig, encoder.encode(`${header}.${payload}`)))) return null;
  const bytes = fromBase64url(payload);
  if (!bytes) return null;
  try {
    const c = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    const sub = Number(c.sub);
    if (!Number.isSafeInteger(sub) || ![c.tv, c.iat, c.exp].every(Number.isSafeInteger) || (c.exp as number) <= now) return null;
    return { sub, tv: c.tv as number, iat: c.iat as number, exp: c.exp as number };
  } catch {
    return null;
  }
}
