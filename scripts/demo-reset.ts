import "dotenv/config";
import { randomUUID, randomInt } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../src/lib/db";
import { todayRome } from "../src/lib/format";

async function main() {
  const url = new URL(process.env.DATABASE_URL || "");
  if (
    process.env.ALLOW_DEMO !== "1" ||
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  )
    throw new Error(
      "Reset demo riservato al database locale in sviluppo, con ALLOW_DEMO=1.",
    );
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 8 || password.length > 128)
    throw new Error("Imposta DEMO_PASSWORD (8–128 caratteri).");
  const hash = await hashPassword(password);
  const today = todayRome();
  const dateAt = (offset: number) => {
    const date = new Date(today + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  const accounts = await db.$transaction(
    async (tx) => {
      // Explicit order respects every foreign key; migrations remain untouched.
      await tx.auditLog.deleteMany();
      await tx.ticket.deleteMany();
      await tx.paymentConfirmation.deleteMany();
      await tx.mealChoice.deleteMany();
      await tx.meal.deleteMany();
      await tx.participant.deleteMany();
      await tx.booking.deleteMany();
      await tx.menuOption.deleteMany();
      await tx.menuCategory.deleteMany();
      await tx.eventDay.deleteMany();
      await tx.eventSociety.deleteMany();
      await tx.event.deleteMany();
      await tx.activation.deleteMany();
      await tx.session.deleteMany();
      await tx.account.deleteMany();
      await tx.verification.deleteMany();
      await tx.society.updateMany({ data: { managerId: null } });
      await tx.user.deleteMany();
      await tx.society.deleteMany();

      const createUser = (
        email: string,
        name: string,
        role: string,
        societyId: string | null = null,
      ) => {
        const id = randomUUID();
        return tx.user.create({
          data: {
            id,
            email,
            name,
            role,
            societyId,
            active: true,
            emailVerified: true,
            accounts: {
              create: {
                id: randomUUID(),
                accountId: id,
                providerId: "credential",
                password: hash,
              },
            },
          },
        });
      };
      const admin = await createUser(
        "admin@example.test",
        "Amministratore demo",
        "ADMIN",
      );
      const managers = [
        await createUser("gestore@example.test", "Laura Bianchi", "MANAGER"),
        await createUser("gestore2@example.test", "Marco Verdi", "MANAGER"),
      ];
      const societies = [];
      const users = [];
      for (const [i, name, contact, email] of [
        [0, "ASD Atletica Aurora", "Anna Rossi", "societa@example.test"],
        [1, "ASD Nuoto Levante", "Luca Neri", "societa2@example.test"],
        [2, "ASD Polisportiva Stella", "Sara Blu", "societa3@example.test"],
      ] as const) {
        const society = await tx.society.create({
          data: {
            name,
            contact,
            email,
            phone: "000000000" + i,
            profileCompleted: true,
            managerId: managers[i === 2 ? 1 : 0].id,
          },
        });
        societies.push(society);
        users.push(await createUser(email, contact, "SOCIETY", society.id));
      }
      const events = [];
      for (let i = 0; i < 3; i++) {
        const event = await tx.event.create({
          data: {
            name: [
              "Trofeo d’autunno (demo)",
              "Meeting sportivo (demo)",
              "Coppa inverno — menu in preparazione (demo)",
            ][i],
            description: "Evento di prova con dati fittizi.",
            status: "PUBLISHED",
            managerId: managers[i === 1 ? 1 : 0].id,
            opensAt: new Date(Date.now() - 86400000),
            closesAt: new Date(Date.now() + 30 * 86400000),
            accountHolder: "Associazione dimostrativa",
            iban: "IT00X0000000000000000000000",
            instructions:
              "IBAN fittizio: non effettuare bonifici. Dati per prove locali.",
            societies: {
              create: (i === 1 ? [societies[2]] : societies.slice(0, 2)).map(
                (s) => ({ societyId: s.id }),
              ),
            },
          },
        });
        const days = [];
        if (i < 2)
          for (let j = 0; j < 3; j++) {
            days.push(
              await tx.eventDay.create({
                data: {
                  eventId: event.id,
                  date: dateAt(i === 0 ? j : j + 7),
                  description: "Pranzo completo — quattro portate",
                  price: j === 0 ? 1200 : 1300,
                  categories: {
                    create: [
                      ["Primo", ["Pasta al pomodoro", "Riso alle verdure"]],
                      [
                        "Secondo",
                        ["Pollo con patate", "Frittata con insalata"],
                      ],
                      ["Contorno", ["Patate al forno", "Verdure grigliate"]],
                      ["Dolce", ["Crostata di marmellata", "Frutta fresca"]],
                    ].map(([name, options], position) => ({
                      name: name as string,
                      position,
                      required: true,
                      options: {
                        create: (options as string[]).map((name) => ({ name })),
                      },
                    })),
                  },
                },
                include: {
                  categories: {
                    include: { options: true },
                    orderBy: { position: "asc" },
                  },
                },
              }),
            );
          }
        events.push({ ...event, days });
      }
      const scenarios = [
        {
          society: 0,
          event: 0,
          status: "DRAFT",
          count: 2,
          method: "TRANSFER",
          released: false,
        },
        {
          society: 0,
          event: 0,
          status: "SUBMITTED",
          count: 3,
          method: "TRANSFER",
          released: false,
        },
        {
          society: 0,
          event: 0,
          status: "PAID",
          count: 4,
          method: "TRANSFER",
          released: true,
        },
        {
          society: 1,
          event: 0,
          status: "SUBMITTED",
          count: 2,
          method: "CASH",
          released: true,
        },
        {
          society: 1,
          event: 0,
          status: "CANCELLED",
          count: 1,
          method: "POS",
          released: false,
        },
        {
          society: 2,
          event: 1,
          status: "PAID",
          count: 3,
          method: "POS",
          released: true,
        },
      ];
      const codes = new Set<string>();
      for (const [index, scenario] of scenarios.entries()) {
        const society = societies[scenario.society];
        const event = events[scenario.event];
        const total =
          scenario.count * event.days.reduce((sum, day) => sum + day.price, 0);
        const booking = await tx.booking.create({
          data: {
            code: "DEMO-" + String(index + 1).padStart(3, "0"),
            eventId: event.id,
            societyId: society.id,
            status: scenario.status,
            total,
            paymentMethod: scenario.method,
            ticketsReleased: scenario.released,
            draftKey:
              scenario.status === "DRAFT" ? `${event.id}:${society.id}` : null,
            nextParticipant: scenario.count + 1,
            version: scenario.status === "DRAFT" ? 1 : 2,
          },
        });
        for (let p = 0; p < scenario.count; p++) {
          const participant = await tx.participant.create({
            data: {
              bookingId: booking.id,
              number: p + 1,
              name: [
                "Giulia Rossi",
                "Matteo Bianchi",
                "Sofia Verdi",
                "Andrea Neri",
              ][p],
            },
          });
          for (const [j, day] of event.days.entries()) {
            const collected = index === 2 && p === 0 && j === 0;
            const meal = await tx.meal.create({
              data: {
                bookingId: booking.id,
                participantId: participant.id,
                dayId: day.id,
                price: day.price,
                notes: p === 1 ? "Preferenza vegetariana (esempio)" : "",
                collectedAt: collected ? new Date() : null,
                collectedBy: collected ? event.managerId : null,
                choices: {
                  create: day.categories.map((category) => {
                    const option =
                      category.options[p % category.options.length];
                    return {
                      categoryId: category.id,
                      optionId: option.id,
                      categoryName: category.name,
                      optionName: option.name,
                    };
                  }),
                },
              },
            });
            if (scenario.released) {
              const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
              let code: string;
              do {
                code = Array.from(
                  { length: 6 },
                  () => alphabet[randomInt(alphabet.length)],
                ).join("");
              } while (codes.has(code));
              codes.add(code);
              await tx.ticket.create({
                data: { mealId: meal.id, activeKey: meal.id, code },
              });
            }
            if (["SUBMITTED", "PAID"].includes(scenario.status))
              await tx.eventDay.update({
                where: { id: day.id },
                data: { locked: true },
              });
          }
        }
        if (scenario.status === "PAID")
          await tx.paymentConfirmation.create({
            data: {
              bookingId: booking.id,
              activeKey: booking.id,
              amount: total,
              bankDate: today,
              confirmedBy: event.managerId!,
              reference: "Pagamento dimostrativo " + booking.code,
            },
          });
        await tx.auditLog.create({
          data: {
            actorId: admin.id,
            actorName: admin.name,
            action: "DEMO",
            entityId: booking.id,
            details: JSON.stringify({
              note: "Ordine di esempio",
              stato: scenario.status,
            }),
          },
        });
      }
      return [admin, ...managers, ...users].map(({ email, role }) => ({
        email,
        role,
      }));
    },
    { timeout: 30000 },
  );
  console.log(
    "Database locale ripristinato: 3 eventi, 3 società, 6 ordini, 45 pasti, 27 tagliandi.",
  );
  console.table(accounts);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
