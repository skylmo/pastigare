import "dotenv/config";
import { PrismaClient } from "@prisma/client";

async function main() {
  const url = new URL(process.env.DATABASE_URL || "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    throw new Error(
      "Bootstrap automatico consentito solo su PostgreSQL locale.",
    );
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!/^[a-z][a-z0-9_]*$/.test(name))
    throw new Error("Nome database non valido.");
  url.pathname = "/postgres";
  url.searchParams.set("schema", "public");
  const client = new PrismaClient({ datasourceUrl: url.toString() });
  try {
    const found = await client.$queryRaw<
      { datname: string }[]
    >`SELECT datname FROM pg_database WHERE datname = ${name}`;
    if (!found.length)
      await client.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
    console.log(
      `Database locale ${name} disponibile. Esegui npm run db:migrate.`,
    );
  } finally {
    await client.$disconnect();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
