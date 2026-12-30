// Xuất report Cloudflare Web Analytics (lưu lượng + trang xem nhiều nhất) ra CSV.
// Chạy: node .github/scripts/cf-analytics-report.mjs [YYYY-MM] [thư-mục-output]
//   - Không truyền tháng → lấy tháng trước (UTC).
// Env bắt buộc: CF_ANALYTICS_TOKEN (quyền Account Analytics: Read), CF_ACCOUNT_ID, CF_SITE_TAG.
// Truy vấn từng ngày một (tránh giới hạn khoảng thời gian của gói free) rồi cộng dồn.
// CF_SITE_TAG = `siteTag` trên URL dashboard Web Analytics, KHÔNG phải token trong data-cf-beacon của trang.
// Đã lọc bot (bot: 0, như "Exclude bots" trên dashboard). Người dùng chặn script đo không được đếm → thấp hơn thực tế.
import { mkdir, writeFile, appendFile } from "node:fs/promises";
import { join } from "node:path";

const API = "https://api.cloudflare.com/client/v4/graphql";
const LIMIT = 5000;

function env(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Thiếu biến môi trường ${name}`);
  return v;
}

/** Mã sai không làm API báo lỗi mà trả về rỗng → report ghi 0. Chặn sớm. */
function siteTag() {
  const v = env("CF_SITE_TAG").trim();
  if (!/^[0-9a-f]{32}$/.test(v)) {
    throw new Error(`CF_SITE_TAG không hợp lệ: "${v}" (cần 32 ký tự hex — xem siteTag trên URL dashboard Web Analytics)`);
  }
  return v;
}

function monthRange(arg) {
  let y, m;
  if (arg) {
    const match = /^(\d{4})-(\d{2})$/.exec(arg);
    if (!match) throw new Error(`Tháng không hợp lệ: ${arg} (cần YYYY-MM)`);
    y = Number(match[1]);
    m = Number(match[2]) - 1;
  } else {
    const now = new Date();
    y = now.getUTCFullYear();
    m = now.getUTCMonth() - 1;
    if (m < 0) { m = 11; y -= 1; }
  }
  const start = new Date(Date.UTC(y, m, 1));
  const end = new Date(Date.UTC(y, m + 1, 1));
  const label = `${y}-${String(m + 1).padStart(2, "0")}`;
  return { start, end, label };
}

const QUERY = `query($acc: String!, $site: String!, $from: Time!, $to: Time!, $limit: Int!) {
  viewer { accounts(filter: { accountTag: $acc }) {
    total: rumPageloadEventsAdaptiveGroups(limit: 1, filter: { siteTag: $site, bot: 0, datetime_geq: $from, datetime_lt: $to }) {
      count sum { visits }
    }
    paths: rumPageloadEventsAdaptiveGroups(limit: $limit, orderBy: [count_DESC], filter: { siteTag: $site, bot: 0, datetime_geq: $from, datetime_lt: $to }) {
      count sum { visits } dimensions { key: requestPath }
    }
    referers: rumPageloadEventsAdaptiveGroups(limit: $limit, orderBy: [count_DESC], filter: { siteTag: $site, bot: 0, datetime_geq: $from, datetime_lt: $to }) {
      count sum { visits } dimensions { key: refererHost }
    }
    countries: rumPageloadEventsAdaptiveGroups(limit: $limit, orderBy: [count_DESC], filter: { siteTag: $site, bot: 0, datetime_geq: $from, datetime_lt: $to }) {
      count sum { visits } dimensions { key: countryName }
    }
    devices: rumPageloadEventsAdaptiveGroups(limit: $limit, orderBy: [count_DESC], filter: { siteTag: $site, bot: 0, datetime_geq: $from, datetime_lt: $to }) {
      count sum { visits } dimensions { key: deviceType }
    }
  } }
}`;

async function queryDay(token, acc, site, from, to) {
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: QUERY,
      variables: { acc, site, from: from.toISOString(), to: to.toISOString(), limit: LIMIT },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(`GraphQL: ${JSON.stringify(json.errors)}`);
  const account = json.data?.viewer?.accounts?.[0];
  if (!account) throw new Error("Không thấy account — kiểm tra CF_ACCOUNT_ID và quyền token");
  return account;
}

function addRows(map, rows) {
  for (const r of rows) {
    const key = r.dimensions.key || "(trống)";
    const cur = map.get(key) ?? { pageviews: 0, visits: 0 };
    cur.pageviews += r.count;
    cur.visits += r.sum.visits;
    map.set(key, cur);
  }
}

function csvCell(v) {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function toCsv(header, rows) {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

function sorted(map) {
  return [...map.entries()].sort((a, b) => b[1].pageviews - a[1].pageviews);
}

async function main() {
  const token = env("CF_ANALYTICS_TOKEN");
  const acc = env("CF_ACCOUNT_ID");
  const site = siteTag();
  const { start, end, label } = monthRange(process.argv[2]);
  const outDir = process.argv[3] ?? join("analytics-report", label);

  const daily = [];
  const maps = { paths: new Map(), referers: new Map(), countries: new Map(), devices: new Map() };

  for (let d = new Date(start); d < end; d = new Date(d.getTime() + 86_400_000)) {
    const next = new Date(d.getTime() + 86_400_000);
    const day = await queryDay(token, acc, site, d, next);
    const t = day.total[0];
    daily.push([d.toISOString().slice(0, 10), t?.count ?? 0, t?.sum.visits ?? 0]);
    for (const k of Object.keys(maps)) addRows(maps[k], day[k]);
  }

  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "daily.csv"), toCsv(["date", "pageviews", "visits"], daily));
  const files = { paths: "top-pages.csv", referers: "referers.csv", countries: "countries.csv", devices: "devices.csv" };
  const headers = { paths: "path", referers: "referer_host", countries: "country", devices: "device" };
  for (const [k, file] of Object.entries(files)) {
    const rows = sorted(maps[k]).map(([key, v]) => [key, v.pageviews, v.visits]);
    await writeFile(join(outDir, file), toCsv([headers[k], "pageviews", "visits"], rows));
  }

  const totalViews = daily.reduce((s, r) => s + r[1], 0);
  const totalVisits = daily.reduce((s, r) => s + r[2], 0);
  const top = sorted(maps.paths).slice(0, 20);
  const md = [
    `## Báo cáo truy cập ${label}`,
    "",
    `- Lượt xem trang: **${totalViews}**`,
    `- Lượt truy cập: **${totalVisits}**`,
    "",
    "### Top 20 trang",
    "",
    "| # | Trang | Lượt xem | Lượt truy cập |",
    "|---|---|---|---|",
    ...top.map(([p, v], i) => `| ${i + 1} | \`${p}\` | ${v.pageviews} | ${v.visits} |`),
    "",
  ].join("\n");
  await writeFile(join(outDir, "summary.md"), md);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md);

  if (totalViews === 0) {
    console.log(`::warning title=Report ${label} bằng 0::Không có lượt xem nào — kiểm tra variable CF_WEB_ANALYTICS_SITE_TAG và script đo trên trang.`);
  }
  console.log(`Đã xuất ${label}: ${totalViews} lượt xem, ${totalVisits} lượt truy cập → ${outDir}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
