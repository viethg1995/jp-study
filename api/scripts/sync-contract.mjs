// Chép hợp đồng FE – BE sang web. --check: chỉ so, lệch → exit 1.
import { readFileSync, writeFileSync } from "node:fs";

const SRC = new URL("../src/contract.ts", import.meta.url);
const DEST = new URL("../../web/src/lib/api/contract.ts", import.meta.url);
const read = (url) => {
  try {
    return readFileSync(url, "utf8").replaceAll("\r\n", "\n");
  } catch {
    return null;
  }
};

const source = read(SRC);
if (process.argv.includes("--check")) {
  if (read(DEST) !== source) {
    console.error("✗ Hợp đồng ở web lệch với api/src/contract.ts. Chạy: cd api && npm run sync:contract");
    process.exit(1);
  }
  console.log("✓ Hợp đồng FE – BE khớp");
} else {
  writeFileSync(DEST, source);
  console.log("Đã chép hợp đồng sang web/src/lib/api/contract.ts");
}
