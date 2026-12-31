// CORS: chỉ trang của Lu-JP gọi được từ trình duyệt. Không chặn được công cụ ngoài trình duyệt (tự đặt Origin được),
// nên không thay cho kiểm tra token và giới hạn tần suất.

/**
 * Khớp chính xác một mục, hoặc mục dạng `https://*.lu-jp.pages.dev`: `*` thay đúng MỘT nhãn DNS,
 * không khớp tên miền gốc, không khớp nhiều cấp.
 */
export function isAllowedOrigin(origin: string, allowedList: string): boolean {
  if (!origin) return false;
  return allowedList
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .some((entry) => {
      const star = entry.indexOf("://*.");
      if (star === -1) return entry === origin;
      const scheme = entry.slice(0, star + 3); // "https://"
      const suffix = entry.slice(star + 4); // ".lu-jp.pages.dev"
      if (!origin.startsWith(scheme) || !origin.endsWith(suffix)) return false;
      return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(origin.slice(scheme.length, -suffix.length));
    });
}

/** Header CORS; origin không được phép → không có allow-origin, trình duyệt tự chặn. */
export function corsHeaders(origin: string | null): Record<string, string> {
  if (origin === null) return { vary: "origin" };
  return {
    vary: "origin",
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-max-age": "7200",
  };
}
