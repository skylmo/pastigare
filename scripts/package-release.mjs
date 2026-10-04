import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync, renameSync } from "node:fs";
import { dirname, resolve, relative, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(resolve(root, "package.json"));
const flags = new Set(process.argv.slice(2));
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: false, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Comando fallito: ${command} (codice ${result.status ?? 1}).`);
}
function npm(args, options = {}) {
  if (process.platform === "win32") {
    const npmCli = process.env.npm_execpath || resolve(dirname(process.execPath), "node_modules/npm/bin/npm-cli.js");
    run(process.execPath, [npmCli, ...args], options);
  } else run("npm", args, options);
}
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const label = `pastigare-linux-x64-${stamp}`;
const container = resolve(root, "artifacts", label);
const output = resolve(container, "pastigare");
const archive = resolve(root, "artifacts", `${label}.tar.gz`);
// Unique destination: never replace a deployed folder or its database.
mkdirSync(output, { recursive: true });
console.log("Build per Ubuntu/Debian Linux x64 con OpenSSL 3, senza Docker o WSL.");
if (!flags.has("--skip-build")) {
  // Generate away from the DLL loaded by any existing Windows dev server.
  const client = resolve(container, "build-client");
  const tempSchema = resolve(root, "prisma", `.release-${stamp}.prisma`);
  const schema = readFileSync(resolve(root, "prisma/schema.prisma"), "utf8")
    .replace(/generator client\s*\{[\s\S]*?\}/,
      `generator client {\n provider = "prisma-client-js"\n output = ${JSON.stringify(client.replaceAll("\\", "/"))}\n binaryTargets = ["native", "debian-openssl-3.0.x"]\n}`);
  writeFileSync(tempSchema, schema);
  try {
    run(process.execPath, ["node_modules/prisma/build/index.js", "generate", "--schema", tempSchema]);
    const installedClient = resolve(root, "node_modules/.prisma/client");
    mkdirSync(installedClient, { recursive: true });
    for (const file of readdirSync(client)) {
      const source = resolve(client, file), destination = resolve(installedClient, file);
      // Identical engines need no replacement (a running process can hold the DLL).
      if (file.endsWith(".node") && existsSync(destination) && readFileSync(source).equals(readFileSync(destination))) continue;
      cpSync(source, destination, { recursive: true });
    }
    run(process.execPath, ["node_modules/next/dist/bin/next", "build"],
      { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
  } finally {
    rmSync(tempSchema, { force: true });
  }
}
const standalone = resolve(root, ".next/standalone");
if (!existsSync(resolve(standalone, "server.js"))) throw new Error("Build standalone mancante.");
cpSync(standalone, output, {
  recursive: true, dereference: true,
  filter: (source) => !(dirname(source) === standalone && basename(source).startsWith(".env")),
});
cpSync(resolve(root, ".next/static"), resolve(output, ".next/static"), { recursive: true });
if (existsSync(resolve(root, "public"))) cpSync(resolve(root, "public"), resolve(output, "public"), { recursive: true });
for (const weight of [400, 700]) {
  const font = `node_modules/@fontsource/noto-sans/files/noto-sans-latin-${weight}-normal.woff`;
  mkdirSync(dirname(resolve(output, font)), { recursive: true });
  cpSync(resolve(root, font), resolve(output, font));
}
for (const file of ["start.cjs", "runtime-env.cjs", "manage.cjs"]) cpSync(resolve(root, "deploy", file), resolve(output, file));
cpSync(resolve(root, "deploy/ecosystem.runtime.config.cjs"), resolve(output, "ecosystem.config.cjs"));
cpSync(resolve(root, "deploy/runtime.env.example"), resolve(output, ".env.example"));
cpSync(resolve(root, "deploy/backup.py"), resolve(output, "backup.py"));

// Include only the Prisma CLI production dependency tree, for offline migrations.
const copied = new Set();
function copyPackage(name, fromDirectory) {
  const resolver = createRequire(resolve(fromDirectory, "package.json"));
  let packageFile;
  try { packageFile = resolver.resolve(`${name}/package.json`); }
  catch {
    let candidate = dirname(resolver.resolve(name));
    while (true) {
      const file = resolve(candidate, "package.json");
      if (existsSync(file) && JSON.parse(readFileSync(file, "utf8")).name === name) { packageFile = file; break; }
      const parent = dirname(candidate);
      if (parent === candidate) throw new Error(`Package non trovato: ${name}`);
      candidate = parent;
    }
  }
  const source = dirname(packageFile);
  if (copied.has(source)) return;
  copied.add(source);
  const destination = resolve(output, "tools", relative(root, source));
  cpSync(source, destination, { recursive: true, dereference: true,
    filter: (file) => basename(file) !== "node_modules" });
  const metadata = JSON.parse(readFileSync(packageFile, "utf8"));
  for (const dependency of Object.keys(metadata.dependencies || {})) copyPackage(dependency, source);
}
copyPackage("prisma", root);
const { download, BinaryType } = require("@prisma/fetch-engine");
await download({
  binaries: {
    [BinaryType.QueryEngineLibrary]: resolve(output, "node_modules/.prisma/client"),
    [BinaryType.SchemaEngineBinary]: resolve(output, "tools/node_modules/@prisma/engines"),
  },
  binaryTargets: ["debian-openssl-3.0.x"],
  version: require("@prisma/engines-version").enginesVersion,
  showProgress: true,
});
// Next's image optimizer needs Linux sharp/libvips even when compiling on Windows.
const sharp = JSON.parse(readFileSync(resolve(root, "node_modules/sharp/package.json"), "utf8"));
const downloads = resolve(container, "downloads");
mkdirSync(downloads);
for (const name of ["@img/sharp-linux-x64", "@img/sharp-libvips-linux-x64"]) {
  npm(["pack", `${name}@${sharp.optionalDependencies[name]}`, "--ignore-scripts", "--pack-destination", downloads]);
  const file = `${name.slice(1).replaceAll("/", "-")}-${sharp.optionalDependencies[name]}.tgz`;
  const destination = resolve(output, "node_modules", name);
  mkdirSync(destination, { recursive: true });
  run("tar", ["-xzf", resolve(downloads, file), "-C", destination, "--strip-components=1"]);
}
cpSync(resolve(root, "prisma/schema.prisma"), resolve(output, "tools/schema.prisma"));
cpSync(resolve(root, "prisma/migrations"), resolve(output, "tools/migrations"), { recursive: true });
// tsx supplies esbuild, pinned by package-lock.json; bundle admin code, not TS sources.
const esbuild = require(require.resolve("esbuild", { paths: [dirname(require.resolve("tsx/package.json"))] }));
for (const tool of ["admin", "import-sqlite"]) {
  esbuild.buildSync({ absWorkingDir: root, tsconfig: resolve(root, "tsconfig.json"), entryPoints: [`scripts/${tool}.ts`],
    outfile: resolve(output, `tools/${tool}.cjs`), bundle: true, platform: "node",
    format: "cjs", target: "node22", external: ["@prisma/client"], minify: true });
}
const app = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
writeFileSync(resolve(output, "package.json"), JSON.stringify({
  name: app.name, version: app.version, private: true,
  scripts: { start: "node start.cjs", "db:migrate": "node manage.cjs migrate", admin: "node manage.cjs admin" },
  engines: app.engines,
}, null, 2) + "\n");
cpSync(resolve(root, "deploy/INSTALLAZIONE.md"), resolve(output, "INSTALLAZIONE.md"));
for (const binary of [
  "node_modules/.prisma/client/libquery_engine-debian-openssl-3.0.x.so.node",
  "tools/node_modules/@prisma/engines/schema-engine-debian-openssl-3.0.x",
  "node_modules/@img/sharp-linux-x64/lib/sharp-linux-x64-" + sharp.version + ".node",
]) {
  const magic = readFileSync(resolve(output, binary)).subarray(0, 4);
  if (!magic.equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))) throw new Error(`Motore Linux non valido: ${binary}`);
}
run(process.execPath, ["deploy/runtime-smoke.mjs", output]);
run("tar", ["-czf", archive + ".partial", "-C", container, "pastigare"]);
renameSync(archive + ".partial", archive);
console.log(`Cartella pronta: ${output}`);
console.log(`Archivio: ${archive}`);
console.log("Caricare la cartella pastigare. Configurare .env, poi: node manage.cjs migrate; pm2 start ecosystem.config.cjs");
