// Chặn deploy khi chưa điền id database (wrangler.jsonc) → không tạo Worker trỏ vào database không có.
import { unstable_readConfig } from "wrangler";

const env = process.argv[2];
if (env !== "preview" && env !== "production") {
  console.error("Dùng: node scripts/check-deploy.mjs preview|production");
  process.exit(1);
}
const config = unstable_readConfig({ config: new URL("../wrangler.jsonc", import.meta.url).pathname, env });
const db = config.d1_databases.find((d) => d.binding === "DB");
if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(db?.database_id ?? "")) {
  console.error(`✗ Chưa điền database_id của môi trường ${env} trong api/wrangler.jsonc (xem api/README.md)`);
  process.exit(1);
}
console.log(`✓ ${config.name} → database ${db.database_name}`);
