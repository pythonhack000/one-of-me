// Serves the local build on three host names, so the browser treats the sites as three origins.
import { spawn } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SERVER = path.join(ROOT, "vendor/agentic-web/skills/agentify-website/scripts/serve_site.mjs");
const SITES = [
  ["one-of-me", "--port", "8080", "--open-as", "127.0.0.1"],
  ["rule-desk", "--port", "8091", "--open-as", "localhost"],
  ["anzob-air", "--port", "8083", "--host", "::1"],
];

const servers = SITES.map(([folder, ...options]) =>
  spawn(process.execPath, [SERVER, path.join(ROOT, "dist/local", folder), ...options], { stdio: "inherit" }));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => servers.forEach((server) => server.kill()));
