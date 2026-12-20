// Builds the three sites into dist/<target>/. Usage: node scripts/build.mjs [local|production]
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const VENDOR = path.join(ROOT, "vendor/agentic-web/skills/agentify-website");
const SITES = ["one-of-me", "rule-desk", "anzob-air"];
const WITH_ORIGINS = ["js/desks.js"];
const ROUTER = "https://api.otari.ai/api/v1";

const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
const writeJson = (file, value) => writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
const withOrigins = (text, origins) => text.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => {
  if (!origins[key]) throw new Error(`origins.json has no ${key}.`);
  return origins[key];
});

function manifestFor(site, origins, metadata) {
  const peers = site.peers.map((peer) => origins[peer]);
  return {
    brand: site.brand,
    networks: [{ name: site.network, front_man: site.frontMan, hocon: `./${site.network}.network.json`, description: metadata.description, tags: ["agentified-website"], sample_queries: metadata.sample_queries }],
    llm_router: { base_url: ROUTER, mock: false, byok_router: ROUTER },
    allowed_peers: peers,
    peer_policy: { mode: "closed", deny_origins: [], note: peers.length ? "Calls the partner sites in allowed_peers after the visitor agrees." : "Local agents and page-local actions only." },
    agent_mcp: { protocol: "oneofme-agent-mcp/v1", network: site.network, front_man: site.frontMan, available: false, reason: "This is a static bundle; a public MCP facade requires an application host." },
    theme: { primary: site.theme },
    linking: { protocol: "oneofme-link/v1", exports: [{ network: site.network, front_man: site.frontMan, aliases: [site.network, site.frontMan], url: site.network }], imports: [], link_updates: { mode: "browser-local" } },
    deployment: { mode: "static", self_contained_runtime: true, browser_mock: false, direct_byok: true, direct_mcp_requires_cors: true, public_mcp_facade: false },
    actions: { version: 1, module: "./site-actions.js", bridge: "./bridge/action-bridge.html", agentTools: site.actions },
  };
}

/** Response headers in the format Cloudflare Workers and Netlify read. bridge/ must stay frameable by any site. */
function headersFor(site, origins) {
  const peers = site.peers.map((peer) => origins[peer]).join(" ");
  const page = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    `connect-src 'self' https: ${peers}`.trim(),
    `frame-src ${peers || "'none'"}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
  ].join("; ");
  const open = ["agent-manifest.json", `${site.network}.network.json`, "links.json", "agent-mcp.json", ".well-known/oneofme.json", ".well-known/oneofme-agent.json"];
  return [
    `/\n  Content-Security-Policy: ${page}\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff`,
    ...open.map((file) => `/${file}\n  Access-Control-Allow-Origin: *`),
    "/runtime/sandbox-worker.js\n  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
  ].join("\n");
}

async function buildSite(folder, origins, out) {
  const source = path.join(ROOT, "sites", folder);
  const site = await readJson(path.join(source, "site.json"));
  await cp(source, out, { recursive: true, filter: (file) => !file.endsWith("/tests") && !file.endsWith("site.json") });
  await cp(path.join(VENDOR, "runtime"), path.join(out, "runtime"), { recursive: true });
  await cp(path.join(ROOT, "sites/one-of-me/fonts"), path.join(out, "fonts"), { recursive: true });
  const hocon = path.join(out, `${site.network}.hocon`);
  for (const file of [hocon, ...WITH_ORIGINS.map((name) => path.join(out, name))]) {
    const text = await readFile(file, "utf8").catch((error) => { if (error.code === "ENOENT") return null; throw error; });
    if (text !== null) await writeFile(file, withOrigins(text, origins));
  }
  const { parseHocon } = await import(path.join(VENDOR, "runtime/hocon.js"));
  const { metadata } = parseHocon(await readFile(hocon, "utf8"));
  const manifest = path.join(out, "agent-manifest.json");
  await writeJson(manifest, manifestFor(site, origins, metadata));
  await writeJson(path.join(out, "links.json"), { version: 1, networks: { [site.network]: {} } });
  await writeFile(path.join(out, "_headers"), `${headersFor(site, origins)}\n`);
  execFileSync(process.execPath, [path.join(VENDOR, "scripts/build_network.mjs"), hocon, "--manifest", manifest], { stdio: "inherit" });
}

const target = process.argv[2] ?? "local";
const origins = (await readJson(path.join(ROOT, "origins.json")))[target];
if (!origins) throw new Error(`origins.json has no "${target}" section.`);
const dist = path.join(ROOT, "dist", target);
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
for (const folder of SITES) await buildSite(folder, origins, path.join(dist, folder));
