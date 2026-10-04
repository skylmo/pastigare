import "dotenv/config";
import { DatabaseSync } from "node:sqlite";
import { Prisma, PrismaClient } from "@prisma/client";
import { resolve } from "node:path";

function sqliteDate(value: string | number) {
  // SQLite CURRENT_TIMESTAMP is UTC but has no timezone suffix. Parsing it
  // as local time would shift historical audit and ticket timestamps.
  const normalized =
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value)
      ? value.replace(" ", "T") + "Z"
      : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime()))
    throw new Error("Data non valida nel database SQLite.");
  return date;
}

// Read the original SQLite database including its WAL. Do not copy just the
// main .db file: committed data can still be in the WAL.
export async function importSqlite(
  sourcePath: string,
  targetUrl = process.env.DATABASE_URL,
) {
  if (
    !targetUrl?.startsWith("postgresql://") &&
    !targetUrl?.startsWith("postgres://")
  )
    throw new Error("La destinazione deve essere PostgreSQL.");
  const source = new DatabaseSync(resolve(sourcePath), { readOnly: true });
  const target = new PrismaClient({ datasourceUrl: targetUrl });
  const models = [
    "Society",
    "User",
    "Account",
    "Verification",
    "Activation",
    "Event",
    "EventSociety",
    "EventDay",
    "MenuCategory",
    "MenuOption",
    "Booking",
    "Participant",
    "Meal",
    "MealChoice",
    "PaymentConfirmation",
    "Ticket",
    "AuditLog",
  ];
  try {
    // One SQLite read transaction provides a consistent snapshot across tables.
    source.exec("BEGIN");
    const tables = new Set(
      source
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all()
        .map((row) => String(row.name)),
    );
    const snapshots = models.map((name) => {
      const model = Prisma.dmmf.datamodel.models.find((m) => m.name === name)!;
      const rows = tables.has(name)
        ? source.prepare(`SELECT * FROM "${name}"`).all()
        : [];
      const fields = model.fields.filter((f) => f.kind !== "object");
      const data = rows.map((row) =>
        Object.fromEntries(
          fields
            .filter((f) => row[f.name] !== undefined)
            .map((field) => {
              const value = row[field.name];
              return [
                field.name,
                value === null
                  ? null
                  : field.type === "Boolean"
                    ? Boolean(value)
                    : field.type === "DateTime"
                      ? sqliteDate(value as string | number)
                      : value,
              ];
            }),
        ),
      );
      return { name, delegate: name[0].toLowerCase() + name.slice(1), data };
    });
    source.exec("COMMIT");
    await target.$transaction(
      async (tx) => {
        // Import is atomic and deliberately refuses an existing installation.
        for (const { delegate } of snapshots) {
          const model = (
            tx as unknown as Record<string, { count(): Promise<number> }>
          )[delegate];
          if (await model.count())
            throw new Error(
              "Destinazione non vuota: importazione annullata senza modifiche.",
            );
        }
        if (await tx.session.count())
          throw new Error("Destinazione non vuota: sono presenti sessioni.");
        for (const { name, delegate, data } of snapshots) {
          if (!data.length) continue;
          const model = (
            tx as unknown as Record<
              string,
              {
                createMany(input: {
                  data: object[];
                }): Promise<{ count: number }>;
              }
            >
          )[delegate];
          // Bounded batches avoid PostgreSQL's parameter limit on large orders.
          let imported = 0;
          for (let offset = 0; offset < data.length; offset += 500)
            imported += (
              await model.createMany({ data: data.slice(offset, offset + 500) })
            ).count;
          if (imported !== data.length)
            throw new Error(`Conteggio non valido per ${name}.`);
        }
      },
      {
        timeout: 120000,
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
    return snapshots.map(({ name, data }) => ({
      table: name,
      rows: data.length,
    }));
  } finally {
    source.close();
    await target.$disconnect();
  }
}

if (
  /\/import-sqlite\.(ts|cjs)$/.test(
    process.argv[1]?.replaceAll("\\", "/") || "",
  )
) {
  const filename = process.argv[2];
  if (!filename) {
    console.error("Uso: npm run db:import-sqlite -- percorso/dev.db");
    process.exitCode = 1;
  } else
    importSqlite(filename)
      .then((counts) => {
        console.table(counts);
        console.log(
          "Importazione completata. Account e ordini conservati; accedi nuovamente. Gli eventi precedenti restano sotto il controllo dell’admin fino all’assegnazione di un gestore.",
        );
      })
      .catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
      });
}
