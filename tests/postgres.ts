import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { readFileSync, readdirSync } from "node:fs";

export function testDatabaseUrl(schema: string) {
  if (!/^pastigare_test_[a-z0-9_]+$/.test(schema))
    throw new Error("Schema test non valido.");
  const url = new URL(
    process.env.TEST_DATABASE_URL ||
      process.env.DATABASE_URL ||
      "postgresql://postgres:mypassword@localhost:5432/pastigare",
  );
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    throw new Error("I test automatici richiedono PostgreSQL locale.");
  url.searchParams.set("schema", schema);
  return url.toString();
}

export async function prepareTestDatabase(url: string) {
  const schema = new URL(url).searchParams.get("schema")!;
  testDatabaseUrl(schema);
  const client = new PrismaClient({ datasourceUrl: url });
  try {
    // Never reset public or reuse an existing schema.
    await client.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    for (const folder of readdirSync("prisma/migrations")
      .filter((x) => /^\d/.test(x))
      .sort()) {
      const sql = readFileSync(
        `prisma/migrations/${folder}/migration.sql`,
        "utf8",
      );
      for (const statement of sql
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean))
        await client.$executeRawUnsafe(statement);
    }
  } finally {
    await client.$disconnect();
  }
}

export async function dropTestDatabase(url: string) {
  const schema = new URL(url).searchParams.get("schema")!;
  testDatabaseUrl(schema);
  const client = new PrismaClient({ datasourceUrl: url });
  try {
    await client.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  } finally {
    await client.$disconnect();
  }
}
