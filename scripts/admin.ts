import "dotenv/config";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { issueActivation } from "../src/lib/settings";
async function main() {
  const email = process.argv[2]?.trim().toLowerCase(),
    name = process.argv[3] || "Admin";
  if (!email || !email.includes("@"))
    throw new Error('Uso: npm run admin -- email@example.it "Nome admin"');
  if (!process.env.BETTER_AUTH_URL)
    throw new Error("Configura BETTER_AUTH_URL.");
  const existing = await db.user.findUnique({ where: { email } });
  if (existing && existing.role !== "ADMIN")
    throw new Error("Questa email appartiene a un account con un altro ruolo.");
  const user =
    existing ||
    (await db.user.create({
      data: { id: randomUUID(), email, name, role: "ADMIN" },
    }));
  if (!user.active) throw new Error("Admin disattivato.");
  console.log("Link riservato, monouso e valido 24 ore:");
  console.log(await issueActivation(user, user.id));
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
