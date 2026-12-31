// Cảnh báo sắp hết hạn mức miễn phí của Cloudflare (plan/tai-khoan Q5): yêu cầu Worker, dòng đọc / ghi D1 trong ngày.
// Hạn mức tính cho CẢ tài khoản Cloudflare, ngày theo UTC → cộng mọi Worker và database. Quá THRESHOLD → thoát mã 1,
// GitHub gửi email báo workflow lỗi.
// Env: CF_ANALYTICS_TOKEN (quyền Account Analytics: Read), CF_ACCOUNT_ID.
// Log của repo công khai ai cũng xem được → chỉ in "quá / chưa quá ngưỡng", KHÔNG in số.
import { fileURLToPath } from "node:url";

const API = "https://api.cloudflare.com/client/v4/graphql";
export const THRESHOLD = 0.7;
/** Hạn mức mỗi ngày của gói miễn phí, tra 2026-12-31 (nguồn: api/README.md). */
export const LIMITS = { requests: 100_000, rowsRead: 5_000_000, rowsWritten: 100_000 };
const LABELS = { requests: "yêu cầu Worker", rowsRead: "dòng đọc D1", rowsWritten: "dòng ghi D1" };

const QUERY = `query($acc: String!, $from: Time!, $to: Time!, $day: Date!) {
  viewer { accounts(filter: { accountTag: $acc }) {
    workers: workersInvocationsAdaptive(limit: 1, filter: { datetime_geq: $from, datetime_lt: $to }) { sum { requests } }
    d1: d1AnalyticsAdaptiveGroups(limit: 1, filter: { date_geq: $day, date_leq: $day }) { sum { rowsRead rowsWritten } }
  } }
}`;

/** Trả lời của API → số đã dùng. Không có dòng nào = chưa dùng; thiếu account → lỗi (không coi là 0). */
export function usageOf(json) {
  if (json?.errors?.length) throw new Error(`GraphQL: ${json.errors.map((e) => e.message).join("; ")}`);
  const account = json?.data?.viewer?.accounts?.[0];
  if (!account) throw new Error("Không thấy tài khoản: kiểm tra CF_ACCOUNT_ID và quyền token");
  return {
    requests: account.workers[0]?.sum.requests ?? 0,
    rowsRead: account.d1[0]?.sum.rowsRead ?? 0,
    rowsWritten: account.d1[0]?.sum.rowsWritten ?? 0,
  };
}

/** Tên các mục đã chạm ngưỡng. */
export const overLimit = (usage) => Object.keys(LIMITS).filter((k) => usage[k] >= LIMITS[k] * THRESHOLD).map((k) => LABELS[k]);

async function usageOfDay(token, acc, day) {
  const from = `${day}T00:00:00Z`;
  const to = new Date(Date.parse(from) + 86_400_000).toISOString();
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { acc, from, to, day } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return usageOf(await res.json());
}

async function main() {
  const { CF_ANALYTICS_TOKEN: token, CF_ACCOUNT_ID: acc } = process.env;
  if (!token || !acc) throw new Error("Thiếu CF_ANALYTICS_TOKEN hoặc CF_ACCOUNT_ID");
  // Hôm nay (tới giờ chạy) và trọn ngày hôm qua: phần cuối ngày hôm qua lần chạy trước chưa thấy
  for (const [name, ago] of [["Hôm nay", 0], ["Hôm qua", 1]]) {
    const over = overLimit(await usageOfDay(token, acc, new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)));
    if (over.length) {
      process.exitCode = 1;
      console.log(`::error title=Sắp hết hạn mức Cloudflare::${name} đã dùng quá ${THRESHOLD * 100}%: ${over.join(", ")}. Xem số ở dashboard Cloudflare, cách xử lý ở api/README.md.`);
    } else console.log(`${name}: chưa mục nào quá ${THRESHOLD * 100}%.`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
