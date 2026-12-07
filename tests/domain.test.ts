import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync, writeFileSync, readdirSync } from "node:fs";
import path from "node:path";
import {
  testDatabaseUrl,
  prepareTestDatabase,
  dropTestDatabase,
} from "./postgres";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { NO_CHOICE, mealChoiceLabel } from "../src/lib/meal-choices";
const folder = path.resolve("artifacts/domain-" + Date.now());
mkdirSync(folder, { recursive: true });
const databaseUrl = testDatabaseUrl(
  `pastigare_test_domain_${Date.now()}_${process.pid}`,
);
process.env.DATABASE_URL = databaseUrl;
process.env.MAIL_TRANSPORT = "smtp";
// Never use real SMTP credentials loaded from the developer .env.
for (const key of ["SMTP_HOST", "SMTP_FROM", "SMTP_USER", "SMTP_PASSWORD"])
  process.env[key] = "";
let d: typeof import("../src/lib/domain"),
  db: (typeof import("../src/lib/db"))["db"];
const admin = {
  id: "admin",
  name: "Gestore test",
  role: "ADMIN",
  societyId: null,
};
before(async () => {
  await prepareTestDatabase(databaseUrl);
  d = await import("../src/lib/domain");
  db = (await import("../src/lib/db")).db;
});
after(async () => {
  await db.$disconnect();
  await dropTestDatabase(databaseUrl);
});
async function fixture() {
  const society = await db.society.create({
    data: {
      name: "Società test",
      contact: "Referente",
      email: randomUUID() + "@example.test",
    },
  });
  const actor = {
    id: "society-" + society.id,
    name: "Referente",
    role: "SOCIETY",
    societyId: society.id,
  };
  const event = await db.event.create({
    data: {
      name: "Evento test",
      status: "PUBLISHED",
      opensAt: new Date(Date.now() - 86400000),
      closesAt: new Date(Date.now() + 86400000),
      accountHolder: "Test",
      iban: "IT00X0000000000000000000000",
      societies: { create: { societyId: society.id } },
    },
  });
  for (let i = 0; i < 3; i++)
    await db.eventDay.create({
      data: {
        eventId: event.id,
        date: `2026-10-${10 + i}`,
        price: i ? 1300 : 1200,
        categories: {
          create: [
            {
              name: "Primo",
              position: 0,
              options: { create: [{ name: "Pasta" }, { name: "Riso" }] },
            },
            {
              name: "Secondo",
              position: 1,
              options: { create: [{ name: "Pollo" }] },
            },
            {
              name: "Contorno",
              position: 2,
              options: { create: [{ name: "Patate al forno" }] },
            },
            {
              name: "Dolce",
              position: 3,
              options: { create: [{ name: "Crostata" }] },
            },
          ],
        },
      },
    });
  const b = await d.createBooking(actor, event.id, society.id);
  const full = await d.getBooking(actor, b.id);
  return { actor, event, b: full };
}
function draft(b: Awaited<ReturnType<typeof fixture>>["b"], count = 1) {
  return {
    participants: Array.from({ length: count }, (_, i) => ({
      id: "new-" + i,
      name: i % 2 ? "" : "Atleta test",
      meals: b.event.days.slice(0, i < 10 ? 2 : 1).map((day) => ({
        dayId: day.id,
        choices: Object.fromEntries(
          day.categories.map((c) => [c.id, c.options[0].id]),
        ),
      })),
    })),
  };
}
async function submitted(count = 1) {
  const f = await fixture();
  await d.saveDraft(f.actor, f.b.id, 0, draft(f.b, count));
  await d.submitBooking(f.actor, f.b.id, 1);
  return { ...f, b: await d.getBooking(f.actor, f.b.id) };
}
test("20 pasti a 12 + 10 a 13 = 370 euro; 30 tagliandi stabili e permessi", async () => {
  const f = await submitted(20);
  assert.equal(f.b.total, 37000);
  assert.equal(f.b.meals.length, 30);
  await assert.rejects(() => d.paidBooking(f.actor, f.b.id));
  await assert.rejects(() => d.paidBooking(admin, f.b.id));
  await assert.rejects(() =>
    d.getBooking({ ...f.actor, societyId: "other" }, f.b.id),
  );
  await assert.rejects(() =>
    d.confirmPayment(f.actor, f.b.id, 2, 37000, "2026-09-26"),
  );
  await d.confirmPayment(admin, f.b.id, 2, 37000, "2026-09-26");
  await d.confirmPayment(admin, f.b.id, 2, 37000, "2026-09-26");
  const paid = await d.paidBooking(f.actor, f.b.id);
  assert.equal(paid.meals.flatMap((m) => m.tickets).length, 30);
  assert.equal(paid.payments.length, 1);
  const { ticketPdf } = await import("../src/lib/pdf");
  const { PDFDocument } = await import("pdf-lib");
  const bytes = await ticketPdf(paid);
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 3);
  assert.ok(
    paid.meals.every((m) => /^[A-HJ-NP-Z2-9]{6}$/.test(m.tickets[0].code)),
  );
  writeFileSync("artifacts/tagliandi-30.pdf", bytes);
  const long = structuredClone(paid);
  long.society.name =
    "Società sportiva dimostrativa con un nome molto lungo per verificare la stampa"
      .repeat(2)
      .slice(0, 120);
  long.meals = long.meals.slice(0, 1);
  long.meals[0].participant.name =
    "Partecipante con nome e cognome lunghi e caratteri accentati: à è ì ò ù"
      .repeat(2)
      .slice(0, 120);
  long.meals[0].choices = Array.from({ length: 4 }, (_, i) => ({
    ...paid.meals[0].choices[0],
    categoryName: "Portata " + (i + 1),
    optionName:
      "Preparazione con verdure di stagione e contorno, descrizione estesa per il collaudo "
        .repeat(2)
        .slice(0, 160),
  }));
  const longBytes = await ticketPdf(long);
  assert.equal((await PDFDocument.load(longBytes)).getPageCount(), 1);
  writeFileSync("artifacts/tagliando-lungo.pdf", longBytes);
  const extreme = structuredClone(long);
  extreme.event.name = "W".repeat(120);
  extreme.society.name = "W".repeat(120);
  extreme.meals[0].participant.name = "W".repeat(120);
  extreme.meals[0].choices.forEach((c) => {
    c.categoryName = "W".repeat(80);
    c.optionName = "W".repeat(160);
  });
  const extremeBytes = await ticketPdf(extreme);
  assert.equal((await PDFDocument.load(extremeBytes)).getPageCount(), 1);
  writeFileSync("artifacts/tagliando-limiti.pdf", extremeBytes);
  const codes = paid.meals.map((m) => m.tickets[0].code);
  assert.deepEqual(
    (await d.paidBooking(f.actor, f.b.id)).meals.map((m) => m.tickets[0].code),
    codes,
  );
});
test("solo primo: rinunce persistenti, prezzo pieno, cucina e tagliando", async () => {
  const f = await fixture();
  const input = draft(f.b);
  input.participants[0].meals = input.participants[0].meals.slice(0, 1);
  const day = f.b.event.days[0];
  const first = day.categories.find((c) => c.name === "Primo")!;
  input.participants[0].meals[0].choices = Object.fromEntries(
    day.categories.map((c) => [
      c.id,
      c.id === first.id ? c.options[0].id : NO_CHOICE,
    ]),
  );
  await d.saveDraft(f.actor, f.b.id, 0, input);
  const saved = await d.getBooking(f.actor, f.b.id);
  assert.equal(saved.total, day.price);
  assert.equal(
    saved.meals[0].choices.filter((c) => c.optionId === NO_CHOICE).length,
    3,
  );
  // Reopening the editor reconstructs exactly the same choices.
  assert.deepEqual(
    Object.fromEntries(
      saved.meals[0].choices.map((c) => [c.categoryId, c.optionId]),
    ),
    input.participants[0].meals[0].choices,
  );
  await d.submitBooking(f.actor, f.b.id, 1);
  const { report } = await import("../src/lib/reports");
  const r = await report(admin, f.event.id);
  assert.equal(r.kitchen.length, 1);
  assert.equal(r.quantities.length, 1);
  assert.equal(r.quantities[0].option, first.options[0].name);
  assert.equal(r.quantities[0].unpaid, 1);
  await d.confirmPayment(admin, f.b.id, 2, day.price, day.date);
  const paid = await d.paidBooking(f.actor, f.b.id);
  assert.equal(paid.total, day.price);
  assert.equal(paid.meals[0].tickets.length, 1);
  const declined = paid.meals[0].choices.find(
    (c) => c.categoryName === "Secondo",
  )!;
  assert.equal(mealChoiceLabel(declined), "Secondo: Nessuna scelta");
  const { ticketPdf } = await import("../src/lib/pdf");
  const { PDFDocument } = await import("pdf-lib");
  const bytes = await ticketPdf(paid);
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
  writeFileSync("artifacts/tagliando-solo-primo.pdf", bytes);
  const paidReport = await report(admin, f.event.id);
  assert.equal(paidReport.paid, 1);
  assert.equal(paidReport.quantities[0].paid, 1);
});

test("tutte le portate rinunciate e categorie inesistenti non sono inviabili", async () => {
  const f = await fixture();
  const input = draft(f.b);
  for (const meal of input.participants[0].meals)
    for (const key of Object.keys(meal.choices)) meal.choices[key] = NO_CHOICE;
  await d.saveDraft(f.actor, f.b.id, 0, input);
  await assert.rejects(
    () => d.submitBooking(f.actor, f.b.id, 1),
    /almeno un piatto/,
  );
  assert.equal((await d.getBooking(f.actor, f.b.id)).status, "DRAFT");
  input.participants[0].meals[0].choices["unknown-category"] = NO_CHOICE;
  await assert.rejects(
    () => d.saveDraft(f.actor, f.b.id, 1, input),
    /Scelta del menu non valida/,
  );
});

test("bozza incompleta, prezzi alterati ignorati, menu bloccato e versioni", async () => {
  const f = await fixture();
  const input = draft(f.b);
  input.participants[0].meals[0].choices = {};
  await d.saveDraft(f.actor, f.b.id, 0, { ...input, total: 1 } as typeof input);
  await assert.rejects(() => d.submitBooking(f.actor, f.b.id, 1));
  await assert.rejects(() => d.saveDraft(f.actor, f.b.id, 0, draft(f.b)));
  await d.saveDraft(f.actor, f.b.id, 1, draft(f.b));
  await d.submitBooking(f.actor, f.b.id, 2);
  assert.equal((await d.getBooking(f.actor, f.b.id)).total, 2500);
  const { saveDay } = await import("../src/lib/settings");
  await assert.rejects(() =>
    saveDay(admin, {
      id: f.b.event.days[0].id,
      eventId: f.event.id,
      date: "2026-10-10",
      description: "",
      price: 1,
      categories: [{ name: "Primo", required: true, options: ["Pasta"] }],
    }),
  );
});
test("revoca conserva storico, nuovi codici, ritiro errato e annullamento", async () => {
  const f = await submitted();
  await d.confirmPayment(admin, f.b.id, 2, 2500, "2026-09-26");
  let b = await d.paidBooking(admin, f.b.id);
  const old = b.meals[0].tickets[0].code;
  await d.revokePayment(admin, b.id, 3, "Errore bonifico");
  await assert.rejects(() => d.collectMeal(admin, old, b.meals[0].dayId));
  await d.confirmPayment(admin, b.id, 4, 2500, "2026-09-26");
  b = await d.paidBooking(admin, b.id);
  const code = b.meals[0].tickets[0].code;
  assert.notEqual(code, old);
  assert.equal(b.payments.length, 2);
  await assert.rejects(() => d.collectMeal(admin, code, "altra-giornata"));
  await d.collectMeal(admin, code, b.meals[0].dayId);
  await assert.rejects(() => d.revokePayment(admin, b.id, 5, "Errore"));
  await assert.rejects(() => d.collectMeal(admin, code, b.meals[0].dayId));
  await d.undoCollection(admin, b.meals[0].id, "Ritiro errato");
  await d.revokePayment(admin, b.id, 5, "Errore");
  await d.reopenOrCancel(admin, b.id, 6, "DRAFT", "Correzione");
  await d.saveDraft(admin, b.id, 7, draft(b));
  assert.ok(await db.ticket.findUnique({ where: { code: old } }));
});
test("due ritiri simultanei producono una sola registrazione", async () => {
  const f = await submitted();
  await d.confirmPayment(admin, f.b.id, 2, 2500, "2026-09-26");
  const b = await d.paidBooking(admin, f.b.id),
    m = b.meals[0];
  const r = await Promise.allSettled([
    d.collectMeal(admin, m.tickets[0].code, m.dayId),
    d.collectMeal(admin, m.tickets[0].code, m.dayId),
  ]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(
    await db.auditLog.count({ where: { entityId: b.id, action: "RITIRO" } }),
    1,
  );
});
test("doppio pagamento concorrente e riapertura contro saldo", async () => {
  const f = await submitted();
  await Promise.allSettled([
    d.confirmPayment(admin, f.b.id, 2, 2500, "2026-09-26"),
    d.confirmPayment(admin, f.b.id, 2, 2500, "2026-09-26"),
  ]);
  assert.equal(
    await db.paymentConfirmation.count({ where: { bookingId: f.b.id } }),
    1,
  );
  assert.equal(
    await db.ticket.count({ where: { meal: { bookingId: f.b.id } } }),
    2,
  );
  const g = await submitted();
  await Promise.allSettled([
    d.reopenOrCancel(admin, g.b.id, 2, "DRAFT", "Correzione"),
    d.confirmPayment(admin, g.b.id, 2, 2500, "2026-09-26"),
  ]);
  const end = await d.getBooking(admin, g.b.id);
  assert.ok(["PAID", "DRAFT"].includes(end.status));
  assert.equal(end.payments.length, end.status === "PAID" ? 1 : 0);
});
test("report, riapertura, CSV sicuro e fuso orario", async () => {
  const f = await submitted();
  const { report, csvCell } = await import("../src/lib/reports");
  assert.equal((await report(admin, f.event.id)).kitchen.length, 2);
  await d.reopenOrCancel(admin, f.b.id, 2, "DRAFT", "Modifica");
  assert.equal((await report(admin, f.event.id)).kitchen.length, 0);
  assert.ok(csvCell(' =HYPERLINK("x")').startsWith("\"'"));
  const { localRomeToUtc } = await import("../src/lib/format");
  assert.equal(
    localRomeToUtc("2026-10-25T01:30").toISOString(),
    "2026-10-24T23:30:00.000Z",
  );
  assert.equal(
    localRomeToUtc("2026-10-25T03:30").toISOString(),
    "2026-10-25T02:30:00.000Z",
  );
  assert.throws(() => localRomeToUtc("2026-03-29T02:30"));
});
test("password scelta dal gestore, reset e invalidazione sessioni", async () => {
  const { createSociety, resetSocietyPassword } =
    await import("../src/lib/settings");
  const { verifyPassword } = await import("better-auth/crypto");
  const user = await createSociety(
    admin,
    "Nuova",
    "Referente",
    randomUUID() + "@example.test",
    "Password123",
  );
  const old = await db.account.findFirstOrThrow({ where: { userId: user.id } });
  assert.notEqual(old.password, "Password123");
  assert.ok(
    await verifyPassword({ hash: old.password!, password: "Password123" }),
  );
  await db.session.create({
    data: {
      id: randomUUID(),
      userId: user.id,
      token: randomUUID(),
      expiresAt: new Date(Date.now() + 86400000),
    },
  });
  await resetSocietyPassword(admin, user.id, "NuovaPassword123");
  assert.equal(await db.session.count({ where: { userId: user.id } }), 0);
  const account = await db.account.findFirstOrThrow({
    where: { userId: user.id },
  });
  assert.ok(
    await verifyPassword({
      hash: account.password!,
      password: "NuovaPassword123",
    }),
  );
  assert.equal(
    await verifyPassword({ hash: account.password!, password: "Password123" }),
    false,
  );
  await assert.rejects(() =>
    resetSocietyPassword({ ...admin, role: "SOCIETY" }, user.id, "Password123"),
  );
  assert.ok(
    !(
      await db.auditLog.findMany({ where: { entityId: user.societyId! } })
    ).some((log) => log.details.includes("Password")),
  );
});
test("carico rappresentativo: 35 società e 400 pasti nella stessa giornata", async () => {
  const f = await fixture();
  let total = 0;
  for (let i = 0; i < 35; i++) {
    const society = await db.society.create({
      data: {
        name: "Club " + i,
        contact: "Test",
        email: randomUUID() + "@example.test",
      },
    });
    const actor = { ...f.actor, societyId: society.id };
    await db.eventSociety.create({
      data: { eventId: f.event.id, societyId: society.id },
    });
    const booking = await d.createBooking(actor, f.event.id, society.id);
    const count = i < 15 ? 12 : 11;
    total += count;
    const input = draft(f.b, count);
    input.participants.forEach((p) => (p.meals = p.meals.slice(0, 1)));
    await d.saveDraft(actor, booking.id, 0, input);
    await d.submitBooking(actor, booking.id, 1);
  }
  const { report } = await import("../src/lib/reports");
  const r = await report(admin, f.event.id, f.b.event.days[0].id);
  assert.equal(total, 400);
  assert.equal(r.kitchen.length, 400);
});
test("scadenza e duplicati; il gestore può compilare senza motivazione", async () => {
  const f = await fixture(),
    input = draft(f.b);
  input.participants[0].meals.push(input.participants[0].meals[0]);
  await assert.rejects(() => d.saveDraft(f.actor, f.b.id, 0, input));
  await db.event.update({
    where: { id: f.event.id },
    data: { closesAt: new Date(Date.now() - 1000) },
  });
  await assert.rejects(() => d.saveDraft(f.actor, f.b.id, 0, draft(f.b)));
  await d.saveDraft(admin, f.b.id, 0, draft(f.b));
  await d.submitBooking(admin, f.b.id, 1);
  assert.equal((await d.getBooking(admin, f.b.id)).status, "SUBMITTED");
});

test("evento subito pubblicato, società associate e accesso controllato anche dopo la rimozione", async () => {
  const f = await fixture();
  const { saveEvent, saveDay } = await import("../src/lib/settings");
  const { utcToRomeInput } = await import("../src/lib/format");
  const input = {
    managerId: (
      await db.user.create({
        data: {
          id: randomUUID(),
          name: "Gestore evento",
          email: randomUUID() + "@example.test",
          role: "MANAGER",
        },
      })
    ).id,
    name: "Evento da zero",
    description: "",
    closesAt: utcToRomeInput(new Date(Date.now() + 86400000)),
    accountHolder: "Test",
    iban: "IT00X0000000000000000000000",
    instructions: "",
    societyIds: [f.actor.societyId],
  };
  const empty = await saveEvent(admin, { ...input, societyIds: [] });
  assert.equal(
    await db.eventSociety.count({ where: { eventId: empty.id } }),
    0,
  );
  await assert.rejects(
    () => saveEvent(admin, { ...input, managerId: undefined }),
    /gestore/,
  );
  await assert.rejects(() => saveEvent(f.actor, input));
  const event = await saveEvent(admin, input);
  assert.equal(event.status, "PUBLISHED");
  await assert.rejects(
    () => d.createBooking(f.actor, event.id, f.actor.societyId),
    /menu/i,
  );
  await saveDay(admin, {
    eventId: event.id,
    date: "2026-12-20",
    price: 1200,
    description: "",
    categories: ["Primo", "Secondo", "Contorno", "Dolce"].map((name) => ({
      name,
      required: true,
      options: [name + " del giorno"],
    })),
  });
  const booking = await d.createBooking(f.actor, event.id, f.actor.societyId);
  const other = await fixture();
  await assert.rejects(
    () => d.createBooking(other.actor, event.id, other.actor.societyId),
    /non associata/,
  );
  await saveEvent(admin, { ...input, id: event.id, status: "CLOSED" });
  await assert.rejects(
    () => d.saveDraft(f.actor, booking.id, 0, { participants: [] }),
    /non sono aperte/,
  );
  await saveEvent(admin, { ...input, id: event.id, status: "PUBLISHED" });
  // Legacy opening dates do not delay immediate publication.
  await db.event.update({
    where: { id: event.id },
    data: { opensAt: new Date(Date.now() + 86400000) },
  });
  await d.saveDraft(f.actor, booking.id, 0, { participants: [] });
  await saveEvent(admin, {
    ...input,
    id: event.id,
    societyIds: [other.actor.societyId],
  });
  assert.equal((await d.getBooking(f.actor, booking.id)).id, booking.id);
  await assert.rejects(
    () => d.saveDraft(f.actor, booking.id, 1, { participants: [] }),
    /non associata/,
  );
  await assert.rejects(
    () => d.createBooking(f.actor, event.id, f.actor.societyId),
    /non associata/,
  );
});
test("revoca contro ritiro non produce una consegna su pagamento revocato", async () => {
  const f = await submitted();
  await d.confirmPayment(admin, f.b.id, 2, 2500, "2026-09-26");
  const b = await d.paidBooking(admin, f.b.id),
    m = b.meals[0];
  await Promise.allSettled([
    d.revokePayment(admin, b.id, 3, "Correzione bonifico"),
    d.collectMeal(admin, m.tickets[0].code, m.dayId),
  ]);
  const final = await d.getBooking(admin, b.id);
  if (final.status === "SUBMITTED")
    assert.equal(final.meals.filter((m) => m.collectedAt).length, 0);
  else {
    assert.equal(final.status, "PAID");
    assert.ok(final.meals.some((m) => m.collectedAt));
  }
});
test("una persona in tre giorni, omonimi distinti e variazione prezzo prima dell’invio", async () => {
  const f = await fixture(),
    input = draft(f.b, 2);
  const last = f.b.event.days[2];
  input.participants[0].meals.push({
    dayId: last.id,
    choices: Object.fromEntries(
      last.categories.map((c) => [c.id, c.options[0].id]),
    ),
  });
  input.participants[1].name = input.participants[0].name;
  await d.saveDraft(f.actor, f.b.id, 0, input);
  const b = await d.getBooking(f.actor, f.b.id);
  assert.equal(b.participants.length, 2);
  assert.equal(
    b.meals.filter((m) => m.participantId === b.participants[0].id).length,
    3,
  );
  await db.eventDay.update({ where: { id: last.id }, data: { price: 1400 } });
  await assert.rejects(
    () => d.submitBooking(f.actor, b.id, 1),
    /prezzo è cambiato/,
  );
  await d.saveDraft(f.actor, b.id, 1, input);
  await d.submitBooking(f.actor, b.id, 2);
  assert.equal((await d.getBooking(f.actor, b.id)).total, 6400);
});
test("ordini aggiuntivi: saldo della sola differenza e tagliandi precedenti invariati", async () => {
  const f = await submitted();
  await d.confirmPayment(admin, f.b.id, 2, 2500, "2026-09-26");
  const paid = await d.paidBooking(f.actor, f.b.id),
    oldCodes = paid.meals.map((m) => m.tickets[0].code);
  const second = await d.createBooking(f.actor, f.event.id, f.actor.societyId);
  assert.notEqual(second.id, paid.id);
  assert.equal(
    (await d.createBooking(f.actor, f.event.id, f.actor.societyId)).id,
    second.id,
  );
  const input = draft(paid);
  input.participants[0].meals = input.participants[0].meals.slice(0, 1);
  await d.saveDraft(f.actor, second.id, 0, input);
  await d.submitBooking(f.actor, second.id, 1);
  const { report } = await import("../src/lib/reports");
  let r = await report(admin, f.event.id);
  assert.equal(r.paid, 2);
  assert.equal(
    r.bookings
      .filter((b) => b.status === "SUBMITTED")
      .reduce((n, b) => n + b.total, 0),
    1200,
  );
  await assert.rejects(() => d.paidBooking(f.actor, second.id));
  await d.confirmPayment(admin, second.id, 2, 1200, "2026-09-26");
  assert.deepEqual(
    (await d.paidBooking(f.actor, paid.id)).meals.map((m) => m.tickets[0].code),
    oldCodes,
  );
  r = await report(admin, f.event.id);
  assert.equal(r.paid, 3);
  assert.equal(
    r.bookings.reduce((n, b) => n + b.total, 0),
    3700,
  );
  await d.revokePayment(admin, second.id, 3, "Correzione aggiunta");
  assert.equal((await d.paidBooking(f.actor, paid.id)).status, "PAID");
});
test("menu guidato: quattro portate, duplicati rifiutati e piatti già usati preservati", async () => {
  const f = await fixture();
  const { saveDay } = await import("../src/lib/settings");
  const day = f.b.event.days[0];
  const input = {
    id: day.id,
    eventId: f.event.id,
    date: day.date,
    description: "",
    price: 1200,
    categories: day.categories.map((c) => ({
      name: c.name,
      required: true,
      options: c.options.map((o) => o.name),
    })),
  };
  await assert.rejects(() =>
    saveDay(admin, { ...input, categories: input.categories.slice(0, 2) }),
  );
  await assert.rejects(() =>
    saveDay(admin, {
      ...input,
      categories: input.categories.map((c, i) =>
        i ? c : { ...c, options: ["Pasta", "pasta"] },
      ),
    }),
  );
  await saveDay(admin, input);
  await d.saveDraft(f.actor, f.b.id, 0, draft(f.b));
  await assert.rejects(() =>
    saveDay(admin, {
      ...input,
      categories: input.categories.map((c, i) =>
        i ? c : { ...c, options: ["Nuovo piatto"] },
      ),
    }),
  );
});

test("POS e contanti: tagliandi prima del saldo, codici stabili e revoca", async () => {
  for (const method of ["POS", "CASH"]) {
    const f = await submitted();
    await assert.rejects(() =>
      d.releaseTickets(f.actor, f.b.id, f.b.version, method),
    );
    await d.releaseTickets(admin, f.b.id, f.b.version, method);
    const released = await d.paidBooking(f.actor, f.b.id);
    assert.equal(released.status, "SUBMITTED");
    assert.equal(released.paymentMethod, method);
    assert.equal(released.payments.length, 0);
    const codes = released.meals.map((m) => m.tickets[0].code);
    await d.confirmPayment(
      admin,
      released.id,
      released.version,
      released.total,
      "2026-09-29",
    );
    const paid = await d.paidBooking(f.actor, released.id);
    assert.deepEqual(
      paid.meals.map((m) => m.tickets[0].code),
      codes,
    );
    await d.revokePayment(admin, paid.id, paid.version, "Correzione test");
    await assert.rejects(() => d.paidBooking(f.actor, paid.id));
  }
});
test("note, metodo, anagrafica, SMTP non configurato e ordine portate", async () => {
  const f = await fixture();
  const input: import("../src/lib/domain").DraftInput = draft(f.b, 1);
  input.participants[0].meals[0].notes = "Allergia alle noci";
  input.paymentMethod = "CASH";
  await d.saveDraft(f.actor, f.b.id, f.b.version, input);
  const saved = await d.getBooking(f.actor, f.b.id);
  assert.equal(saved.meals[0].notes, "Allergia alle noci");
  assert.equal(saved.paymentMethod, "CASH");
  const { saveProfile } = await import("../src/lib/profile");
  const profile = {
    name: "Società",
    legalName: "ASD Test",
    sdi: "",
    pec: "",
    vatNumber: "",
    address: "Via Roma 1",
    email: "test@example.test",
    contact: "Mario",
    phone: "0123456789",
    invoiceRequested: true,
  };
  await assert.rejects(() => saveProfile(f.actor, { ...profile, phone: "" }));
  await saveProfile(f.actor, {
    ...profile,
    vatNumber: "12345678901",
    sdi: "0000000",
  });
  assert.equal(
    (await db.society.findUniqueOrThrow({ where: { id: f.actor.societyId } }))
      .profileCompleted,
    true,
  );
  await d.submitBooking(f.actor, saved.id, saved.version);
  const submitted = await d.getBooking(f.actor, saved.id);
  await d.releaseTickets(admin, submitted.id, submitted.version, "CASH");
  const { sendBookingMail } = await import("../src/lib/mail");
  process.env.SMTP_HOST = "";
  process.env.SMTP_FROM = "";
  assert.match(await sendBookingMail(admin, saved.id), /Email non inviata/);
  const { report } = await import("../src/lib/reports");
  assert.deepEqual(
    (await report(admin, saved.eventId, saved.meals[0].dayId)).quantities.map(
      (q) => q.category,
    ),
    ["Primo", "Secondo", "Contorno", "Dolce"],
  );
});

test("profilo società: completamento con soli dati del referente", async () => {
  const { saveProfile } = await import("../src/lib/profile");
  const { actor: user } = await fixture();
  const society = await db.society.findUniqueOrThrow({
    where: { id: user.societyId! },
  });
  await saveProfile(user, {
    name: "ASD Nuova",
    contact: "Anna Rossi",
    phone: "0123456789",
    legalName: "ignored",
    invoiceRequested: true,
  });
  const saved = await db.society.findUniqueOrThrow({
    where: { id: society.id },
  });
  assert.equal(saved.profileCompleted, true);
  assert.equal(saved.legalName, "");
  assert.equal(saved.invoiceRequested, false);
});
test("fattura per ordine: bozza incompleta, validazione invio e dati indipendenti dal profilo", async () => {
  const f = await fixture();
  const input: import("../src/lib/domain").DraftInput = draft(f.b, 1);
  input.invoiceRequested = true;
  input.billing = {
    legalName: "",
    vatNumber: "",
    address: "",
    email: "",
    pec: "",
    sdi: "",
  };
  await d.saveDraft(f.actor, f.b.id, 0, input);
  await assert.rejects(() => d.submitBooking(f.actor, f.b.id, 1), /fattura/);
  input.billing = {
    legalName: "ASD Fatturazione",
    vatNumber: "12345678901",
    address: "Via Roma 1",
    email: "billing@example.test",
    sdi: "0000000",
    pec: "",
  };
  await d.saveDraft(f.actor, f.b.id, 1, input);
  await d.submitBooking(f.actor, f.b.id, 2);
  await db.society.update({
    where: { id: f.actor.societyId },
    data: { legalName: "Altro nome", invoiceRequested: false },
  });
  const saved = await d.getBooking(f.actor, f.b.id);
  assert.equal(saved.invoiceRequested, true);
  assert.equal(JSON.parse(saved.billingDetails).legalName, "ASD Fatturazione");
  const next = await d.createBooking(f.actor, f.b.eventId, f.actor.societyId);
  assert.equal(next.invoiceRequested, false);
  const nextFull = await d.getBooking(f.actor, next.id);
  const nextInput: import("../src/lib/domain").DraftInput = draft(nextFull, 1);
  nextInput.invoiceRequested = false;
  await d.saveDraft(f.actor, next.id, 0, nextInput);
  await d.submitBooking(f.actor, next.id, 1);
});

test("attivazione admin: otto caratteri accettati, sette rifiutati senza consumare il link", async () => {
  const { issueActivation, activate } = await import("../src/lib/settings");
  const user = await db.user.create({
    data: {
      id: randomUUID(),
      name: "Admin password",
      email: randomUUID() + "@example.test",
      role: "ADMIN",
    },
  });
  const link = await issueActivation(admin, user.id);
  const token = new URL(link).searchParams.get("token")!;
  await assert.rejects(() => activate(token, "1234567"), /8 a 128/);
  assert.equal(
    (await db.activation.findFirstOrThrow({ where: { userId: user.id } }))
      .usedAt,
    null,
  );
  await activate(token, "12345678");
  const account = await db.account.findFirstOrThrow({
    where: { userId: user.id },
  });
  assert.equal(
    await (
      await import("better-auth/crypto")
    ).verifyPassword({ hash: account.password!, password: "12345678" }),
    true,
  );
});

test("migrazione fatture: conserva richiesta e dati degli ordini preesistenti", () => {
  const legacy = new DatabaseSync(":memory:");
  try {
    for (const name of readdirSync("prisma/legacy-sqlite-migrations")
      .filter((x) => /^\d/.test(x) && x < "202610010001_order_billing")
      .sort())
      legacy.exec(
        readFileSync(
          `prisma/legacy-sqlite-migrations/${name}/migration.sql`,
          "utf8",
        ),
      );
    legacy.exec(`INSERT INTO Society (id, name, contact, email, legalName, vatNumber, address, sdi, invoiceRequested) VALUES ('s','Società','Anna','anna@example.test','ASD Vecchia','12345678901','Via Roma 1','0000000',1);
    INSERT INTO Event (id,name,opensAt,closesAt,accountHolder,iban) VALUES ('e','Evento',0,0,'ASD','IT00');
    INSERT INTO Booking (id,code,eventId,societyId,updatedAt,status,total,ticketsReleased) VALUES ('b','PG-OLD','e','s',0,'PAID',2400,1);`);
    legacy.exec(
      readFileSync(
        "prisma/legacy-sqlite-migrations/202610010001_order_billing/migration.sql",
        "utf8",
      ),
    );
    const row = legacy.prepare("SELECT * FROM Booking WHERE id = 'b'").get()!;
    assert.equal(row.invoiceRequested, 1);
    assert.equal(row.status, "PAID");
    assert.equal(row.total, 2400);
    assert.equal(row.ticketsReleased, 1);
    assert.equal(
      JSON.parse(String(row.billingDetails)).legalName,
      "ASD Vecchia",
    );
  } finally {
    legacy.close();
  }
});

test("gestori isolati: ordini, menu, pagamenti, report, ritiri e riassegnazione", async () => {
  const settings = await import("../src/lib/settings");
  const { report } = await import("../src/lib/reports");
  const manager = await settings.saveManager(admin, {
    name: "Gestore A",
    email: randomUUID() + "@example.test",
    password: "Password-Test-2026",
  });
  const other = await settings.saveManager(admin, {
    name: "Gestore B",
    email: randomUUID() + "@example.test",
    password: "Password-Test-2026",
  });
  const f = await submitted();
  await db.event.update({
    where: { id: f.event.id },
    data: { managerId: manager.id },
  });
  await assert.rejects(() => d.getBooking(other, f.b.id), /non disponibile/);
  await assert.rejects(
    () => d.createBooking(other, f.event.id, f.actor.societyId),
    /non disponibile/,
  );
  await assert.rejects(
    () => d.reopenOrCancel(other, f.b.id, 2, "DRAFT", "Prova"),
    /non disponibile/,
  );
  await assert.rejects(
    () => d.confirmPayment(other, f.b.id, 2, f.b.total, "2026-10-04"),
    /non disponibile/,
  );
  const day = f.b.event.days[2];
  const dayInput = {
    id: day.id,
    eventId: f.event.id,
    date: day.date,
    description: "",
    price: day.price,
    categories: day.categories.map((c) => ({
      name: c.name,
      required: c.required,
      options: c.options.map((o) => o.name),
    })),
  };
  await assert.rejects(
    () => settings.saveDay(other, dayInput),
    /non disponibile/,
  );
  await settings.saveDay(manager, dayInput);
  assert.equal((await report(other, f.event.id)).bookings.length, 0);
  assert.equal((await report(manager, f.event.id)).bookings.length, 1);
  assert.equal((await report(admin, f.event.id)).bookings.length, 1);
  await d.confirmPayment(
    manager,
    f.b.id,
    2,
    f.b.total,
    "2026-10-04",
    "Incasso",
    "Saldo ricevuto",
  );
  const paid = await d.paidBooking(manager, f.b.id);
  assert.equal(paid.payments[0].confirmedBy, manager.id);
  assert.equal(paid.payments[0].notes, "Saldo ricevuto");
  const meal = paid.meals[0];
  await assert.rejects(
    () => d.collectMeal(other, meal.tickets[0].code, meal.dayId),
    /non disponibile/,
  );
  await assert.rejects(
    () => d.revokePayment(other, paid.id, paid.version, "Prova"),
    /non disponibile/,
  );
  await d.collectMeal(manager, meal.tickets[0].code, meal.dayId);
  await assert.rejects(
    () => d.undoCollection(other, meal.id, "Prova"),
    /non disponibile/,
  );
  await d.undoCollection(admin, meal.id, "Supporto admin");
  const input = {
    id: f.event.id,
    name: f.event.name,
    description: "",
    closesAt: (await import("../src/lib/format")).utcToRomeInput(
      f.event.closesAt,
    ),
    status: "PUBLISHED",
    accountHolder: "Test",
    iban: f.event.iban,
    instructions: "",
    societyIds: [f.actor.societyId],
  };
  await assert.rejects(
    () => settings.saveEvent(manager, { ...input, managerId: other.id }),
    /amministratore/,
  );
  await assert.rejects(
    () => settings.saveEvent(manager, input),
    /amministratore/,
  );
  const beforeEvent = await db.event.findUniqueOrThrow({
    where: { id: f.event.id },
  });
  await db.society.update({
    where: { id: f.actor.societyId },
    data: { managerId: manager.id },
  });
  await settings.associateSocieties(manager, {
    eventId: f.event.id,
    societyIds: [],
  });
  assert.equal(
    await db.eventSociety.count({ where: { eventId: f.event.id } }),
    0,
  );
  await settings.associateSocieties(manager, {
    eventId: f.event.id,
    societyIds: input.societyIds,
    name: "Manomesso",
    status: "CLOSED",
  });
  assert.deepEqual(
    await db.event.findUniqueOrThrow({ where: { id: f.event.id } }),
    beforeEvent,
  );
  await assert.rejects(
    () =>
      settings.associateSocieties(other, {
        eventId: f.event.id,
        societyIds: [],
      }),
    /non disponibile/,
  );
  await assert.rejects(
    () =>
      settings.associateSocieties(f.actor, {
        eventId: f.event.id,
        societyIds: [],
      }),
    /gestore/,
  );
  await assert.rejects(
    () => settings.saveEvent(manager, { ...input, id: undefined }),
    /amministratore/,
  );
  const bankInput = {
    eventId: f.event.id,
    accountHolder: "Conto prova",
    iban: "it00 x0000000000000000000000",
    instructions: "Causale: codice ordine",
    name: "Manomesso",
    status: "CLOSED",
    managerId: other.id,
  };
  await settings.saveEventBank(manager, bankInput);
  const withBank = await db.event.findUniqueOrThrow({
    where: { id: f.event.id },
  });
  assert.equal(withBank.accountHolder, bankInput.accountHolder);
  assert.equal(withBank.iban, "IT00X0000000000000000000000");
  assert.equal(withBank.instructions, bankInput.instructions);
  assert.equal(withBank.name, beforeEvent.name);
  assert.equal(withBank.status, beforeEvent.status);
  assert.equal(withBank.managerId, beforeEvent.managerId);
  assert.equal(withBank.closesAt.getTime(), beforeEvent.closesAt.getTime());
  await assert.rejects(
    () => settings.saveEventBank(other, bankInput),
    /non disponibile/,
  );
  await assert.rejects(
    () => settings.saveEventBank(f.actor, bankInput),
    /gestore/,
  );
  await settings.saveEvent(admin, { ...input, managerId: other.id });
  await assert.rejects(() => d.getBooking(manager, f.b.id), /non disponibile/);
  assert.equal((await d.getBooking(other, f.b.id)).id, f.b.id);
  assert.equal((await report(manager, f.event.id)).bookings.length, 0);
  await settings.setManagerActive(admin, other.id, false);
  await assert.rejects(() => d.getBooking(other, f.b.id), /non disponibile/);
  assert.equal((await d.getBooking(admin, f.b.id)).id, f.b.id);
});

test("creazione società e credenziali dei gestori rispettano proprietà e account condivisi", async () => {
  const settings = await import("../src/lib/settings");
  const manager = await settings.saveManager(admin, {
    name: "Gestore società",
    email: randomUUID() + "@example.test",
    password: "Password-Test-2026",
  });
  const other = await settings.saveManager(admin, {
    name: "Altro gestore",
    email: randomUUID() + "@example.test",
    password: "Password-Test-2026",
  });
  const user = await settings.createSociety(
    manager,
    "Società gestita",
    "Referente",
    randomUUID() + "@example.test",
    "Password-Test-2026",
  );
  const society = await db.society.findUniqueOrThrow({
    where: { id: user.societyId! },
  });
  assert.equal(society.managerId, manager.id);
  await assert.rejects(
    () => settings.resetSocietyPassword(other, user.id, "Password-Nuova-2026"),
    /solo dall’admin/,
  );
  await assert.rejects(
    () => settings.setSocietyActive(other, society.id, false),
    /solo dall’admin/,
  );
  await settings.resetSocietyPassword(manager, user.id, "Password-Nuova-2026");
  const f = await fixture();
  await db.event.update({
    where: { id: f.event.id },
    data: { managerId: other.id },
  });
  await db.eventSociety.create({
    data: { eventId: f.event.id, societyId: society.id },
  });
  await assert.rejects(
    () =>
      settings.resetSocietyPassword(manager, user.id, "Password-Altra-2026"),
    /solo dall’admin/,
  );
  await settings.resetSocietyPassword(admin, user.id, "Password-Admin-2026");
  await assert.rejects(
    () =>
      settings.saveManager(manager, {
        name: "Escalation",
        email: randomUUID() + "@example.test",
        password: "Password-Test-2026",
      }),
    /amministratore/,
  );
  await assert.rejects(
    () =>
      settings.resetManagerPassword(manager, other.id, "Password-Test-2026"),
    /amministratore/,
  );
  await settings.resetManagerPassword(admin, other.id, "Password-Nuova-2026");
  const account = await db.account.findFirstOrThrow({
    where: { userId: other.id },
  });
  assert.equal(
    await (
      await import("better-auth/crypto")
    ).verifyPassword({
      hash: account.password!,
      password: "Password-Nuova-2026",
    }),
    true,
  );
});

test("importazione SQLite atomica: conserva ordini, fatture, incassi e tagliandi", async () => {
  const sourcePath = path.join(folder, "legacy.db");
  const source = new DatabaseSync(sourcePath);
  for (const name of readdirSync("prisma/legacy-sqlite-migrations")
    .filter((x) => /^\d/.test(x))
    .sort())
    source.exec(
      readFileSync(
        `prisma/legacy-sqlite-migrations/${name}/migration.sql`,
        "utf8",
      ),
    );
  source.exec(`
    INSERT INTO Society (id,name,contact,email,profileCompleted) VALUES ('import-s','Società storica','Anna','anna@example.test',1);
    INSERT INTO User (id,name,email,role,updatedAt) VALUES ('import-admin','Admin','admin@example.test','ADMIN',0);
    INSERT INTO Event (id,name,opensAt,closesAt,status,accountHolder,iban) VALUES ('import-e','Evento storico',0,0,'CLOSED','ASD','IT00');
    INSERT INTO EventSociety (eventId,societyId) VALUES ('import-e','import-s');
    INSERT INTO EventDay (id,eventId,date,price,locked) VALUES ('import-day','import-e','2026-10-04',2400,1);
    INSERT INTO Booking (id,code,eventId,societyId,status,total,ticketsReleased,invoiceRequested,billingDetails,updatedAt) VALUES ('import-b','PG-HISTORY','import-e','import-s','PAID',2400,1,1,'{"legalName":"ASD Storica"}',0);
    INSERT INTO Participant (id,bookingId,number,name) VALUES ('import-p','import-b',1,'Mario');
    INSERT INTO Meal (id,bookingId,participantId,dayId,price,notes) VALUES ('import-m','import-b','import-p','import-day',2400,'Nota storica');
    INSERT INTO Ticket (id,mealId,code,activeKey) VALUES ('import-t','import-m','ABC123','import-m');
    INSERT INTO PaymentConfirmation (id,bookingId,activeKey,amount,bankDate,confirmedBy) VALUES ('import-pay','import-b','import-b',2400,'2026-10-04','import-admin');
  `);
  const issuedAt = source
    .prepare("SELECT issuedAt FROM Ticket WHERE id = 'import-t'")
    .get()!.issuedAt;
  source.close();
  const url = testDatabaseUrl(
    `pastigare_test_import_${Date.now()}_${process.pid}`,
  );
  await prepareTestDatabase(url);
  const target = new (await import("@prisma/client")).PrismaClient({
    datasourceUrl: url,
  });
  try {
    const { importSqlite } = await import("../scripts/import-sqlite");
    await importSqlite(sourcePath, url);
    const booking = await target.booking.findUniqueOrThrow({
      where: { id: "import-b" },
      include: d.bookingInclude,
    });
    assert.equal(booking.total, 2400);
    assert.equal(booking.status, "PAID");
    assert.equal(booking.invoiceRequested, true);
    assert.equal(JSON.parse(booking.billingDetails).legalName, "ASD Storica");
    assert.equal(booking.meals[0].tickets[0].code, "ABC123");
    assert.equal(
      booking.meals[0].tickets[0].issuedAt.toISOString(),
      new Date(String(issuedAt).replace(" ", "T") + "Z").toISOString(),
    );
    assert.equal(booking.meals[0].notes, "Nota storica");
    assert.equal(booking.payments[0].confirmedBy, "import-admin");
    assert.equal(booking.event.managerId, null);
    await assert.rejects(() => importSqlite(sourcePath, url), /non vuota/);
    assert.equal(await target.booking.count(), 1);
  } finally {
    await target.$disconnect();
    await dropTestDatabase(url);
  }
});

test("link password società: permessi, sostituzione, monouso, scadenza e accesso disattivato", async () => {
  const settings = await import("../src/lib/settings");
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  const manager = await settings.saveManager(admin, {
    name: "Gestore link",
    email: randomUUID() + "@example.test",
    password: "Password-test-2026",
  });
  const a = {
    id: manager.id,
    name: manager.name,
    role: "MANAGER",
    societyId: null,
  };
  const other = await settings.saveManager(admin, {
    name: "Altro gestore link",
    email: randomUUID() + "@example.test",
    password: "Password-test-2026",
  });
  const user = await settings.createSociety(
    a,
    "Società link",
    "Referente",
    randomUUID() + "@example.test",
  );
  await assert.rejects(
    settings.issueSocietyActivation({ ...a, id: other.id }, user.id),
  );
  await assert.rejects(
    settings.issueSocietyActivation(
      { ...a, role: "SOCIETY", societyId: user.societyId },
      user.id,
    ),
  );
  const first = await settings.issueSocietyActivation(a, user.id);
  const second = await settings.issueSocietyActivation(a, user.id);
  const token = (link: string) => new URL(link).searchParams.get("token")!;
  await assert.rejects(
    settings.activate(token(first.url), "Nuova-password-2026"),
  );
  await settings.activate(token(second.url), "Nuova-password-2026");
  await assert.rejects(
    settings.activate(token(second.url), "Altra-password-2026"),
  );
  const { verifyPassword } = await import("better-auth/crypto");
  const account = await db.account.findFirstOrThrow({
    where: { userId: user.id },
  });
  assert.equal(
    await verifyPassword({
      hash: account.password!,
      password: "Nuova-password-2026",
    }),
    true,
  );
  const expired = await settings.issueSocietyActivation(a, user.id);
  await db.activation.update({
    where: { digest: expired.digest },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  await assert.rejects(
    settings.activate(token(expired.url), "Altra-password-2026"),
  );
  const disabled = await settings.issueSocietyActivation(a, user.id);
  await settings.setSocietyActive(a, user.societyId!, false);
  await assert.rejects(
    settings.activate(token(disabled.url), "Altra-password-2026"),
  );
  await assert.rejects(settings.issueSocietyActivation(a, user.id));
});

test("email accesso: contenuto, SMTP accettato, errori persistenti e segreti esclusi dai log", async () => {
  const settings = await import("../src/lib/settings");
  const mail = await import("../src/lib/mail");
  const original = nodemailer.createTransport;
  const keys = [
    "SMTP_HOST",
    "SMTP_FROM",
    "SMTP_USER",
    "SMTP_PASSWORD",
    "BETTER_AUTH_URL",
  ];
  const old = keys.map((k) => process.env[k]);
  const user = await settings.createSociety(
    admin,
    "Società email",
    "Referente",
    randomUUID() + "@example.test",
  );
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  process.env.SMTP_HOST = "smtp.example.test";
  process.env.SMTP_FROM = "noreply@example.test";
  process.env.SMTP_USER = "smtp-secret-user";
  process.env.SMTP_PASSWORD = "smtp-secret-password";
  let content: import("nodemailer/lib/mailer").Options | undefined;
  let closed = 0;
  try {
    nodemailer.createTransport = (() => ({
      sendMail: async (value: import("nodemailer/lib/mailer").Options) => {
        content = value;
        return { accepted: [user.email] };
      },
      close: () => {
        closed++;
      },
    })) as unknown as typeof original;
    const sent = await mail.sendSocietyAccessMail(admin, user.id);
    assert.equal(sent.ok, true);
    assert.equal(content?.to, user.email);
    const url = String(content?.text).match(
      /http:\/\/localhost:3000\/activate\?token=[a-f0-9]+/,
    )?.[0];
    assert.ok(url);
    const log = await db.mailLog.findUniqueOrThrow({
      where: { id: sent.logId },
    });
    assert.equal(log.status, "SENT");
    assert.equal(log.diagnostic, "");
    assert.ok(
      !JSON.stringify(log).includes(new URL(url).searchParams.get("token")!),
    );
    nodemailer.createTransport = (() => ({
      sendMail: async () => {
        throw Object.assign(
          new Error("Authentication smtp-secret-password failed token=abc123"),
          {
            code: "EAUTH",
            responseCode: 535,
            response: "535 Credentials smtp-secret-user rejected",
          },
        );
      },
      close: () => {
        closed++;
      },
    })) as unknown as typeof original;
    const failed = await mail.sendSocietyAccessMail(admin, user.id);
    assert.equal(failed.ok, false);
    const error = await db.mailLog.findUniqueOrThrow({
      where: { id: failed.logId },
    });
    assert.equal(error.status, "ERROR");
    assert.match(error.diagnostic, /EAUTH/);
    assert.match(error.diagnostic, /535/);
    assert.ok(!error.diagnostic.includes(process.env.SMTP_PASSWORD!));
    assert.ok(!error.diagnostic.includes(process.env.SMTP_USER!));
    assert.ok(!error.diagnostic.includes("abc123"));
    assert.equal(
      await db.activation.count({ where: { userId: user.id, usedAt: null } }),
      0,
    );
    assert.equal(closed, 2);
    delete process.env.SMTP_HOST;
    const missing = await mail.sendSocietyAccessMail(admin, user.id);
    assert.equal(missing.ok, false);
    assert.match(
      (await db.mailLog.findUniqueOrThrow({ where: { id: missing.logId } }))
        .diagnostic,
      /SMTP non configurato/,
    );
  } finally {
    nodemailer.createTransport = original;
    keys.forEach((k, i) => {
      if (old[i] === undefined) delete process.env[k];
      else process.env[k] = old[i];
    });
  }
});

test("logo evento: immagine valida, limiti, isolamento tra gestori e accesso società", async () => {
  const settings = await import("../src/lib/settings");
  const logo = await import("../src/lib/event-logo");
  const { actor, event } = await fixture();
  const png = await (
    await import("sharp")
  )
    .default({
      create: {
        width: 20,
        height: 20,
        channels: 4,
        background: { r: 20, g: 80, b: 60, alpha: 1 },
      },
    })
    .png()
    .toBuffer();
  const file = new File([png], "logo.png", { type: "image/png" });
  await logo.saveEventLogo(admin, event.id, file);
  assert.match(
    (await logo.getEventLogo(actor, event.id))!,
    /^data:image\/png;base64,/,
  );
  assert.equal(
    await logo.getEventLogo({ ...actor, societyId: "unrelated" }, event.id),
    null,
  );
  await assert.rejects(
    logo.saveEventLogo(
      { ...admin, role: "MANAGER", id: "unrelated" },
      event.id,
      file,
    ),
  );
  await assert.rejects(logo.saveEventLogo(actor, event.id, file));
  await assert.rejects(
    logo.readLogo(new File(["<svg></svg>"], "fake.png", { type: "image/png" })),
  );
  await assert.rejects(
    logo.readLogo(
      new File([new Uint8Array(logo.maxLogoBytes + 1)], "large.png"),
    ),
  );
  const huge = Buffer.from(png);
  huge.writeUInt32BE(5000, 16);
  await assert.rejects(logo.readLogo(new File([huge], "huge.png")));
  await assert.rejects(
    logo.readLogo(new File([png.subarray(0, 25)], "broken.png")),
  );
  // Historical orders keep the logo accessible after association is removed.
  await db.eventSociety.deleteMany({ where: { eventId: event.id } });
  assert.ok(await logo.getEventLogo(actor, event.id));
  await logo.saveEventLogo(admin, event.id, null, true);
  assert.equal(await logo.getEventLogo(actor, event.id), null);
});

test("iscrizione evento: token, duplicati, accessi esistenti e cancellazioni admin", async () => {
  const r = await import("../src/lib/event-registration");
  const s = await import("../src/lib/settings");
  const manager = await db.user.create({
    data: {
      id: randomUUID(),
      name: "Gestore iscrizioni",
      email: randomUUID() + "@example.test",
      role: "MANAGER",
    },
  });
  const event = await db.event.create({
    data: {
      name: "Evento iscrizioni",
      managerId: manager.id,
      status: "PUBLISHED",
      opensAt: new Date(),
      closesAt: new Date(Date.now() + 86400000),
      accountHolder: "",
      iban: "",
    },
  });
  const input = {
    name: "Società autonoma",
    contact: "Referente",
    phone: "3331234567",
    email: randomUUID() + "@example.test",
    password: "Registration-2026!",
  };
  await assert.rejects(r.registerSocietyForEvent("invalid", input));
  const user = await r.registerSocietyForEvent(event.registrationToken, input);
  const society = await db.society.findUniqueOrThrow({
    where: { id: user.societyId! },
  });
  assert.equal(society.managerId, manager.id);
  assert.equal(society.profileCompleted, true);
  assert.equal(society.phone, input.phone);
  assert.equal(user.role, "SOCIETY");
  await assert.rejects(
    r.registerSocietyForEvent(event.registrationToken, input),
    /già registrata/,
  );
  assert.equal(await db.society.count({ where: { email: input.email } }), 1);
  await r.joinEvent(user, event.registrationToken);
  assert.equal(
    await db.eventSociety.count({ where: { eventId: event.id } }),
    1,
  );
  await assert.rejects(r.joinEvent(manager, event.registrationToken));
  await assert.rejects(s.deleteSociety(manager, society.id));
  await assert.rejects(s.deleteEvent(manager, event.id));
  await assert.rejects(s.deleteEvent(admin, event.id), /società associate/);
  await s.associateSocieties(manager, { eventId: event.id, societyIds: [] });
  assert.equal(
    await db.eventSociety.count({ where: { eventId: event.id } }),
    0,
  );
  await r.joinEvent(user, event.registrationToken);
  await db.event.update({
    where: { id: event.id },
    data: { status: "CLOSED" },
  });
  await assert.rejects(r.joinEvent(user, event.registrationToken));
  await assert.rejects(
    r.registerSocietyForEvent(event.registrationToken, {
      ...input,
      email: randomUUID() + "@example.test",
    }),
  );
  await db.event.update({
    where: { id: event.id },
    data: { status: "PUBLISHED", closesAt: new Date(Date.now() - 1000) },
  });
  await assert.rejects(r.joinEvent(user, event.registrationToken));
  await db.event.update({
    where: { id: event.id },
    data: { closesAt: new Date(Date.now() + 86400000) },
  });
  await db.user.update({ where: { id: manager.id }, data: { active: false } });
  await assert.rejects(r.joinEvent(user, event.registrationToken));
  await db.user.update({ where: { id: manager.id }, data: { active: true } });
  await s.setSocietyActive(admin, society.id, false);
  await assert.rejects(r.joinEvent(user, event.registrationToken));
  await s.deleteSociety(admin, society.id);
  assert.equal(await db.user.findUnique({ where: { id: user.id } }), null);
  assert.equal(await db.account.count({ where: { userId: user.id } }), 0);
  await s.deleteEvent(admin, event.id);
  assert.equal(await db.event.findUnique({ where: { id: event.id } }), null);
  const historic = await fixture();
  await db.eventSociety.deleteMany({ where: { eventId: historic.event.id } });
  await assert.rejects(
    s.deleteEvent(admin, historic.event.id),
    /ordini storici/,
  );
  const data = draft(historic.b, 1);
  await db.eventSociety.create({
    data: { eventId: historic.event.id, societyId: historic.actor.societyId },
  });
  await d.saveDraft(historic.actor, historic.b.id, 0, data);
  await d.submitBooking(historic.actor, historic.b.id, 1);
  const submitted = await d.getBooking(historic.actor, historic.b.id);
  await d.confirmPayment(
    admin,
    submitted.id,
    submitted.version,
    submitted.total,
    "2026-10-08",
  );
  const tickets = await db.ticket.findMany({
    where: { meal: { bookingId: submitted.id } },
  });
  assert.ok(tickets.length);
  await s.deleteSociety(admin, historic.actor.societyId);
  assert.equal(
    await db.booking.findUnique({ where: { id: submitted.id } }),
    null,
  );
  assert.equal(
    await db.ticket.count({ where: { id: { in: tickets.map((t) => t.id) } } }),
    0,
  );
  await s.deleteEvent(admin, historic.event.id);
  assert.equal(
    await db.eventDay.count({ where: { eventId: historic.event.id } }),
    0,
  );
});
