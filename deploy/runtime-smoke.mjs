import { spawn, spawnSync } from "node:child_process";
import { readFile, readdir, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { once } from "node:events";
import { createRequire } from "node:module";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

const root = resolve(process.argv[2]);
const envFile = resolve(root, ".env");
if (existsSync(envFile)) throw new Error("Smoke test consentito solo su un pacchetto nuovo senza .env.");
const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const config = parseEnv(await readFile(resolve(projectRoot, ".env"), "utf8"));
const databaseUrl = new URL(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || config.DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(databaseUrl.hostname))
  throw new Error("Smoke test del pacchetto consentito solo su PostgreSQL locale.");
const schema = `pastigare_test_runtime_${Date.now()}_${process.pid}`;
databaseUrl.searchParams.set("schema", schema);
const require = createRequire(resolve(root, "package.json"));
const { PrismaClient } = require("@prisma/client");
const client = new PrismaClient({ datasourceUrl: databaseUrl.toString() });
const port = "3099";
let server;
try {
  await client.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  await writeFile(envFile, [
    `DATABASE_URL="${databaseUrl.toString()}"`,
    'BETTER_AUTH_URL="https://smoke.example.invalid"',
    'BETTER_AUTH_SECRET="smoke-only-secret-with-more-than-32-characters"',
    'HOSTNAME="127.0.0.1"', `PORT="${port}"`,
  ].join("\n"));
  for (const args of [["migrate"], ["admin", "admin@example.invalid", "Smoke test"]]) {
    const check = spawnSync(process.execPath, ["manage.cjs", ...args], { cwd: root, encoding: "utf8" });
    if (check.status !== 0) throw new Error(`Strumento ${args[0]} fallito: ${check.stderr}\n${check.stdout}`);
    if (args[0] === "admin" && !check.stdout.includes("https://smoke.example.invalid/activate?token=")) {
      throw new Error("Creazione admin fallita.");
    }
  }
  server = spawn(process.execPath, ["start.cjs"], { cwd: root, stdio: "inherit" });
  let healthy = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error("Il server standalone si è fermato.");
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`);
      healthy = response.ok && (await response.json()).status === "ok";
      if (healthy) break;
    } catch {}
    await new Promise((done) => setTimeout(done, 500));
  }
  if (!healthy) throw new Error("Health check standalone/Prisma fallito.");
  const login = await fetch(`http://127.0.0.1:${port}/login`);
  if (!login.ok || !(await login.text()).includes("<html")) throw new Error("Pagina login non disponibile.");
  const files = await readdir(resolve(root, ".next/static"), { recursive: true });
  const asset = files.find((file) => file.endsWith(".css"));
  if (!asset) throw new Error("CSS compilato mancante.");
  const css = await fetch(`http://127.0.0.1:${port}/_next/static/${asset.replaceAll("\\", "/")}`);
  if (!css.ok || !(await css.text()).length) throw new Error("Asset statici non disponibili.");
  for (const weight of [400, 700]) {
    const bytes = await readFile(resolve(root,
      `node_modules/@fontsource/noto-sans/files/noto-sans-latin-${weight}-normal.woff`));
    if (!bytes.length) throw new Error("Font PDF mancante.");
  }
  console.log("Runtime verificato: .env locale, migrazioni, creazione admin, PostgreSQL, login, CSS e font PDF.");
} finally {
  if (server && server.exitCode === null) {
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    await exited;
  }
  await rm(envFile, { force: true });
  await client.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await client.$disconnect();
}
