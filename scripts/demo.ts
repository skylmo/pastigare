import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../src/lib/db";
import { todayRome } from "../src/lib/format";
async function main() {
  if (process.env.ALLOW_DEMO !== "1" || process.env.NODE_ENV === "production")
    throw new Error("Demo solo in sviluppo: imposta ALLOW_DEMO=1.");
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 12)
    throw new Error("Imposta DEMO_PASSWORD (almeno 12 caratteri).");
  const hash = await hashPassword(password);
  const s =
    (await db.society.findFirst({
      where: { email: "societa@example.test" },
    })) ||
    (await db.society.create({
      data: {
        name: "Atletica Aurora (demo)",
        contact: "Referente demo",
        email: "societa@example.test",
      },
    }));
  for (const [email, name, role, societyId] of [
    ["admin@example.test", "Admin demo", "ADMIN", null],
    ["gestore@example.test", "Gestore demo", "MANAGER", null],
    ["societa@example.test", "Referente demo", "SOCIETY", s.id],
  ] as const) {
    const user = await db.user.upsert({
      where: { email },
      create: {
        id: randomUUID(),
        email,
        name,
        role,
        societyId,
        emailVerified: true,
      },
      update: {},
    });
    await db.account.upsert({
      where: {
        providerId_accountId: { providerId: "credential", accountId: user.id },
      },
      create: {
        id: randomUUID(),
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: hash,
      },
      update: { password: hash },
    });
  }
  const manager = await db.user.findUniqueOrThrow({
    where: { email: "gestore@example.test" },
  });
  await db.society.update({
    where: { id: s.id },
    data: { managerId: manager.id },
  });
  if (
    !(await db.event.findFirst({
      where: { name: "Trofeo di settembre (demo)" },
    }))
  ) {
    const event = await db.event.create({
      data: {
        managerId: manager.id,
        name: "Trofeo di settembre (demo)",
        description: "Dati dimostrativi fittizi",
        status: "PUBLISHED",
        opensAt: new Date(Date.now() - 86400000),
        closesAt: new Date(Date.now() + 86400000 * 30),
        accountHolder: "Associazione dimostrativa",
        iban: "IT00X0000000000000000000000",
        instructions: "IBAN dimostrativo: non effettuare bonifici.",
        societies: { create: { societyId: s.id } },
      },
    });
    for (let i = 0; i < 3; i++) {
      const date = new Date(todayRome() + "T12:00:00Z");
      date.setUTCDate(date.getUTCDate() + i);
      await db.eventDay.create({
        data: {
          eventId: event.id,
          date: date.toISOString().slice(0, 10),
          price: i === 0 ? 1200 : 1300,
          categories: {
            create: [
              {
                name: "Primo",
                required: true,
                position: 0,
                options: {
                  create: [
                    { name: "Pasta al pomodoro" },
                    { name: "Riso alle verdure" },
                  ],
                },
              },
              {
                name: "Secondo",
                required: true,
                position: 1,
                options: {
                  create: [
                    { name: "Pollo con patate" },
                    { name: "Frittata con insalata" },
                  ],
                },
              },
              {
                name: "Contorno",
                required: true,
                position: 2,
                options: { create: [{ name: "Patate al forno" }] },
              },
              {
                name: "Dolce",
                required: true,
                position: 3,
                options: { create: [{ name: "Crostata di marmellata" }] },
              },
            ],
          },
        },
      });
    }
  }
  console.log(
    "Demo pronta: admin@example.test, gestore@example.test e societa@example.test. Password fornita tramite DEMO_PASSWORD.",
  );
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
