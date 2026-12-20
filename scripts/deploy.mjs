// Publishes dist/production as three Cloudflare Workers, so each site keeps its own origin.
import { execFileSync } from "node:child_process";
import path from "node:path";

const DIST = path.resolve(import.meta.dirname, "../dist/production");
const WORKERS = { "rule-desk": "name-rule-desk", "anzob-air": "anzob-air", "one-of-me": "one-of-me" };

for (const [folder, name] of Object.entries(WORKERS)) {
  execFileSync("npx", ["wrangler", "deploy", "--name", name, "--assets", path.join(DIST, folder), "--compatibility-date", "2026-12-01"], { stdio: "inherit" });
}
