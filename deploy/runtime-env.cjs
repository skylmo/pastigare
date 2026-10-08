const fs = require("node:fs");
const path = require("node:path");
module.exports = function configure(root) {
  process.chdir(root);
  if (!fs.existsSync(path.join(root, ".env"))) {
    throw new Error(
      "File .env mancante: copiare .env.example in .env e configurarlo.",
    );
  }
  const fileEnv = require("node:util").parseEnv(
    fs.readFileSync(path.join(root, ".env"), "utf8"),
  );
  Object.assign(process.env, fileEnv);
  if (
    !process.env.BETTER_AUTH_URL ||
    !process.env.BETTER_AUTH_SECRET ||
    process.env.BETTER_AUTH_SECRET.length < 32 ||
    process.env.BETTER_AUTH_SECRET.includes("replace-with")
  ) {
    throw new Error(
      "Configurare BETTER_AUTH_URL e BETTER_AUTH_SECRET (almeno 32 caratteri casuali) in .env.",
    );
  }
  const database = process.env.DATABASE_URL;
  if (!database || !/^postgres(ql)?:\/\//.test(database))
    throw new Error(
      "Configurare DATABASE_URL con l’URL PostgreSQL (postgresql://...).",
    );
  const url = new URL(database);
  if (!url.hostname || !url.pathname.slice(1))
    throw new Error("DATABASE_URL PostgreSQL non valido.");
  process.env.NODE_ENV = "production";
  // HOSTNAME is often set by the OS to the machine name; use the configured bind address.
  process.env.HOSTNAME = fileEnv.HOSTNAME || "127.0.0.1";
  process.env.PORT ||= "3000";
};
