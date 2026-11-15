// Copies the root .env (canonical) into each package that loads its own env.
// Usage: node scripts/sync-env.mjs
import { copyFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, ".env");
const targets = ["apps/web/.env", "packages/db/.env", "apps/bot/.env"];

if (!existsSync(source)) {
  console.error(".env not found at project root — copy .env.example to .env first.");
  process.exit(1);
}

for (const target of targets) {
  copyFileSync(source, resolve(root, target));
  console.log(`synced -> ${target}`);
}
