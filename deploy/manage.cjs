const { spawnSync } = require("node:child_process");
const path = require("node:path");
require("./runtime-env.cjs")(__dirname);
const [command, ...args] = process.argv.slice(2);
let entry;
let cliArgs;
if (command === "migrate" && args.length === 0) {
  if (process.platform === "linux") {
    require("node:fs").chmodSync(path.join(__dirname, "tools/node_modules/@prisma/engines/schema-engine-debian-openssl-3.0.x"), 0o755);
  }
  entry = path.join(__dirname, "tools/node_modules/prisma/build/index.js");
  cliArgs = ["migrate", "deploy", "--schema", path.join(__dirname, "tools/schema.prisma")];
} else if (command === "admin" && args.length >= 1 && args.length <= 2) {
  entry = path.join(__dirname, "tools/admin.cjs");
  cliArgs = args;
} else if (command === "import-sqlite" && args.length === 1) {
  entry = path.join(__dirname, "tools/import-sqlite.cjs");
  cliArgs = args;
} else {
  console.error('Uso: node manage.cjs migrate | node manage.cjs admin email@example.it "Nome admin" | node manage.cjs import-sqlite percorso/database.db');
  process.exit(1);
}
const result = spawnSync(process.execPath, [entry, ...cliArgs], { cwd: __dirname, env: process.env, stdio: "inherit" });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
