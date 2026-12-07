import { randomBytes, randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db, ready } from "./db";
import { billingSchema, billingError, readBilling } from "./billing";
import { timeLabel } from "./format";
import { NO_CHOICE, NO_CHOICE_LABEL } from "./meal-choices";
export type Actor = {
  id: string;
  name: string;
  role: string;
  societyId: string | null;
};
type Tx = Prisma.TransactionClient;
export class RuleError extends Error {}
export function requireAdmin(a: Actor) {
  if (a.role !== "ADMIN")
    throw new RuleError("Operazione riservata all’amministratore.");
}
export function isStaff(a: Actor) {
  return a.role === "ADMIN" || a.role === "MANAGER";
}
export function requireStaff(a: Actor) {
  if (!isStaff(a)) throw new RuleError("Operazione riservata al gestore.");
}
export function eventScope(a: Actor): Prisma.EventWhereInput {
  requireStaff(a);
  return a.role === "ADMIN"
    ? {}
    : { managerId: a.id, manager: { active: true } };
}
export function societyScope(a: Actor): Prisma.SocietyWhereInput {
  requireStaff(a);
  return a.role === "ADMIN"
    ? {}
    : {
        OR: [
          { managerId: a.id },
          { events: { some: { event: eventScope(a) } } },
        ],
      };
}
export async function requireEventAccess(tx: Tx, a: Actor, eventId: string) {
  const event = await tx.event.findFirst({
    where: { id: eventId, ...eventScope(a) },
  });
  if (!event) throw new RuleError("Evento non disponibile.");
  return event;
}
export async function requireOwner(
  a: Actor,
  b: { societyId: string; eventId: string },
  tx: Tx = db,
) {
  if (isStaff(a)) await requireEventAccess(tx, a, b.eventId);
  else if (a.role !== "SOCIETY" || !a.societyId || a.societyId !== b.societyId)
    throw new RuleError("Prenotazione non disponibile.");
}
export function reasonRequired(reason: string) {
  if (reason.trim().length < 3)
    throw new RuleError("Inserisci una motivazione (almeno 3 caratteri).");
}
export const bookingInclude = {
  event: {
    include: {
      days: {
        orderBy: { date: "asc" as const },
        include: {
          categories: {
            orderBy: { position: "asc" as const },
            include: { options: true },
          },
        },
      },
    },
  },
  society: true,
  participants: { orderBy: { number: "asc" as const } },
  meals: {
    include: {
      choices: true,
      participant: true,
      day: true,
      tickets: { where: { revokedAt: null } },
    },
  },
  payments: { orderBy: { confirmedAt: "desc" as const } },
} satisfies Prisma.BookingInclude;
export type FullBooking = Prisma.BookingGetPayload<{
  include: typeof bookingInclude;
}>;
export async function audit(
  tx: Tx,
  a: Actor,
  action: string,
  entityId: string,
  details: unknown = {},
) {
  await tx.auditLog.create({
    data: {
      actorId: a.id,
      actorName: a.name,
      action,
      entityId,
      details: JSON.stringify(details),
    },
  });
}
export async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  await ready();
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(fn, {
        maxWait: 5000,
        timeout: 15000,
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (e) {
      if (
        attempt < 2 &&
        e instanceof Prisma.PrismaClientKnownRequestError &&
        ["P1008", "P2034", "P2028"].includes(e.code)
      )
        continue;
      throw e;
    }
  }
}
async function load(tx: Tx, a: Actor, id: string) {
  const b = await tx.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });
  if (!b) throw new RuleError("Prenotazione non disponibile.");
  await requireOwner(a, b, tx);
  return b;
}
export async function getBooking(a: Actor, id: string) {
  await ready();
  return load(db, a, id);
}
function checkWindow(
  a: Actor,
  e: { status: string; opensAt: Date; closesAt: Date },
  reason: string,
) {
  const now = new Date();
  const valid = e.status === "PUBLISHED" && now <= e.closesAt;
  if (!valid) {
    if (!isStaff(a)) throw new RuleError("Le prenotazioni non sono aperte.");
  }
}
async function requireEventSociety(tx: Tx, eventId: string, societyId: string) {
  if (
    !(await tx.eventSociety.findUnique({
      where: { eventId_societyId: { eventId, societyId } },
    }))
  )
    throw new RuleError(
      "Società non associata all’evento. Il gestore può associarla da Modifica evento.",
    );
}
function checkVersion(actual: number, expected: number) {
  if (actual !== expected)
    throw new RuleError(
      "La prenotazione è cambiata. Ricarica la pagina prima di continuare.",
    );
}
async function updateState(tx: Tx, b: FullBooking, status: string) {
  const r = await tx.booking.updateMany({
    where: { id: b.id, version: b.version, status: b.status },
    data: {
      status,
      draftKey: status === "DRAFT" ? `${b.eventId}:${b.societyId}` : null,
      version: { increment: 1 },
    },
  });
  if (r.count !== 1)
    throw new RuleError("La prenotazione è cambiata. Ricarica la pagina.");
}
export async function createBooking(
  a: Actor,
  eventId: string,
  societyId: string,
  reason = "",
) {
  if (
    !isStaff(a) &&
    (a.role !== "SOCIETY" || !a.societyId || a.societyId !== societyId)
  )
    throw new RuleError("Società non disponibile.");
  return transaction(async (tx) => {
    if (isStaff(a)) await requireEventAccess(tx, a, eventId);
    await requireEventSociety(tx, eventId, societyId);
    const existing = await tx.booking.findUnique({
      where: { draftKey: `${eventId}:${societyId}` },
    });
    if (existing) return existing;
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    checkWindow(a, event, reason);
    if (!(await tx.eventDay.count({ where: { eventId } })))
      throw new RuleError(
        "Il menu non è ancora pronto. Il gestore deve aggiungere almeno una giornata.",
      );
    const society = await tx.society.findUnique({ where: { id: societyId } });
    if (!society?.active) throw new RuleError("Società non attiva.");
    const b = await tx.booking.create({
      data: {
        eventId,
        societyId,
        draftKey: `${eventId}:${societyId}`,
        code: "PG-" + randomBytes(5).toString("hex").toUpperCase(),
      },
    });
    await audit(tx, a, "CREAZIONE", b.id, { reason });
    return b;
  });
}
export const draftSchema = z.object({
  invoiceRequested: z.boolean().optional(),
  billing: billingSchema.optional(),
  paymentMethod: z.enum(["TRANSFER", "POS", "CASH"]).optional(),
  participants: z
    .array(
      z.object({
        id: z.string().max(100),
        name: z.string().trim().max(120),
        meals: z
          .array(
            z.object({
              dayId: z.string(),
              notes: z.string().trim().max(500).optional(),
              choices: z.record(z.string(), z.string()),
            }),
          )
          .max(30),
      }),
    )
    .max(500),
});
export type DraftInput = z.infer<typeof draftSchema>;
export async function saveDraft(
  a: Actor,
  id: string,
  version: number,
  input: DraftInput,
  reason = "",
) {
  const data = draftSchema.parse(input);
  return transaction(async (tx) => {
    const b = await load(tx, a, id);
    checkVersion(b.version, version);
    if (b.status !== "DRAFT")
      throw new RuleError("Solo le bozze sono modificabili.");
    await requireEventSociety(tx, b.eventId, b.societyId);
    checkWindow(a, b.event, reason);
    if (
      new Set(data.participants.map((p) => p.id)).size !==
      data.participants.length
    )
      throw new RuleError("Partecipanti duplicati.");
    const known = new Map(b.participants.map((p) => [p.id, p]));
    await tx.meal.deleteMany({ where: { bookingId: id } });
    await tx.participant.deleteMany({
      where: {
        bookingId: id,
        id: {
          notIn: data.participants
            .filter((p) => known.has(p.id))
            .map((p) => p.id),
        },
      },
    });
    let next = b.nextParticipant,
      total = 0;
    for (const p of data.participants) {
      if (!known.has(p.id) && !p.id.startsWith("new-"))
        throw new RuleError("Partecipante non valido.");
      const participant = known.has(p.id)
        ? await tx.participant.update({
            where: { id: p.id },
            data: { name: p.name },
          })
        : await tx.participant.create({
            data: { bookingId: id, name: p.name, number: next++ },
          });
      if (new Set(p.meals.map((m) => m.dayId)).size !== p.meals.length)
        throw new RuleError("Giornata duplicata per un partecipante.");
      for (const m of p.meals) {
        const day = b.event.days.find((d) => d.id === m.dayId);
        if (!day) throw new RuleError("Giornata non valida.");
        const choices = [];
        for (const [categoryId, optionId] of Object.entries(m.choices)) {
          if (!optionId) continue;
          const category = day.categories.find((c) => c.id === categoryId),
            option = category?.options.find((o) => o.id === optionId);
          if (!category || (!option && optionId !== NO_CHOICE))
            throw new RuleError(
              "Scelta del menu non valida. Ricarica il menu.",
            );
          choices.push({
            categoryId,
            optionId,
            categoryName: category.name,
            optionName: optionId === NO_CHOICE ? NO_CHOICE_LABEL : option!.name,
          });
        }
        total += day.price;
        await tx.meal.create({
          data: {
            bookingId: id,
            participantId: participant.id,
            dayId: day.id,
            price: day.price,
            notes: m.notes || "",
            choices: { create: choices },
          },
        });
      }
    }
    await tx.booking.update({
      where: { id },
      data: {
        total,
        nextParticipant: next,
        paymentMethod: data.paymentMethod || b.paymentMethod,
        invoiceRequested: data.invoiceRequested ?? b.invoiceRequested,
        billingDetails: data.billing
          ? JSON.stringify(data.billing)
          : b.billingDetails,
        version: { increment: 1 },
      },
    });
    await audit(tx, a, "SALVATAGGIO_BOZZA", id, {
      reason,
      pasti: data.participants.reduce((n, p) => n + p.meals.length, 0),
    });
  });
}
export async function submitBooking(
  a: Actor,
  id: string,
  version: number,
  reason = "",
) {
  return transaction(async (tx) => {
    const b = await load(tx, a, id);
    checkVersion(b.version, version);
    if (b.status !== "DRAFT")
      throw new RuleError("La prenotazione non è una bozza.");
    await requireEventSociety(tx, b.eventId, b.societyId);
    checkWindow(a, b.event, reason);
    if (!b.meals.length) throw new RuleError("Inserisci almeno un pasto.");
    if (
      b.paymentMethod === "TRANSFER" &&
      (!b.event.accountHolder || b.event.iban.length < 15)
    )
      throw new RuleError(
        "Il gestore deve completare i dati per il bonifico dell’evento.",
      );
    if (b.invoiceRequested) {
      const error = billingError(readBilling(b.billingDetails));
      if (error) throw new RuleError(error);
    }
    let total = 0;
    for (const meal of b.meals) {
      const day = b.event.days.find((d) => d.id === meal.dayId)!;
      if (meal.price !== day.price)
        throw new RuleError(
          "Il prezzo è cambiato. Salva di nuovo la bozza e controlla il riepilogo prima di inviare.",
        );
      const choices = [];
      for (const c of day.categories) {
        const selected = meal.choices.find((mc) => mc.categoryId === c.id);
        const option = c.options.find((o) => o.id === selected?.optionId);
        const declined = selected?.optionId === NO_CHOICE;
        if (c.required && !option && !declined)
          throw new RuleError(
            `Seleziona ${c.name.toLowerCase()} per ${meal.participant.name || "Atleta " + meal.participant.number} (${day.date}).`,
          );
        if (selected && !option && !declined)
          throw new RuleError("Il menu è cambiato. Salva nuovamente la bozza.");
        if (option || declined)
          choices.push({
            categoryId: c.id,
            optionId: declined ? NO_CHOICE : option!.id,
            categoryName: c.name,
            optionName: declined ? NO_CHOICE_LABEL : option!.name,
          });
      }
      if (
        meal.choices.some(
          (c) => !day.categories.some((d) => d.id === c.categoryId),
        )
      )
        throw new RuleError("Il menu è cambiato. Salva nuovamente la bozza.");
      if (!choices.some((c) => c.optionId !== NO_CHOICE))
        throw new RuleError(
          `Scegli almeno un piatto per ${meal.participant.name || "Atleta " + meal.participant.number} (${day.date}), oppure togli la spunta a «Pasto previsto».`,
        );
      await tx.mealChoice.deleteMany({ where: { mealId: meal.id } });
      await tx.meal.update({
        where: { id: meal.id },
        data: { price: day.price, choices: { create: choices } },
      });
      total += day.price;
      await tx.eventDay.update({
        where: { id: day.id },
        data: { locked: true },
      });
    }
    await updateState(tx, b, "SUBMITTED");
    await tx.booking.update({ where: { id }, data: { total } });
    await audit(tx, a, "INVIO", id, { total, reason, pasti: b.meals.length });
  });
}
export async function reopenOrCancel(
  a: Actor,
  id: string,
  version: number,
  status: "DRAFT" | "CANCELLED",
  reason: string,
) {
  requireStaff(a);
  reasonRequired(reason);
  return transaction(async (tx) => {
    const b = await load(tx, a, id);
    checkVersion(b.version, version);
    if (
      status === "DRAFT"
        ? b.status !== "SUBMITTED"
        : !["DRAFT", "SUBMITTED"].includes(b.status)
    )
      throw new RuleError("Transizione non consentita.");
    if (
      status === "DRAFT" &&
      (await tx.booking.findUnique({
        where: { draftKey: `${b.eventId}:${b.societyId}` },
      }))
    )
      throw new RuleError(
        "Esiste già un ordine in bozza per questa società. Invialo o annullalo prima di riaprire questo ordine.",
      );
    if (b.meals.some((m) => m.collectedAt))
      throw new RuleError(
        "Sono presenti ritiri: impossibile riaprire o annullare.",
      );
    await tx.ticket.updateMany({
      where: { meal: { bookingId: id }, revokedAt: null },
      data: { revokedAt: new Date(), activeKey: null },
    });
    await tx.booking.update({
      where: { id },
      data: { ticketsReleased: false, notificationSentAt: null },
    });
    await updateState(tx, b, status);
    await audit(tx, a, status === "DRAFT" ? "RIAPERTURA" : "ANNULLAMENTO", id, {
      reason,
      total: b.total,
      pasti: b.meals.map((m) => ({
        participant: m.participant.number,
        day: m.day.date,
        choices: m.choices.map((c) => c.optionName),
      })),
    });
  });
}
export async function confirmPayment(
  a: Actor,
  id: string,
  version: number,
  total: number,
  bankDate: string,
  reference = "",
  notes = "",
) {
  requireStaff(a);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(bankDate) ||
    Number.isNaN(Date.parse(bankDate)) ||
    new Date(bankDate).toISOString().slice(0, 10) !== bankDate
  )
    throw new RuleError("Indica una data pagamento valida.");
  return transaction(async (tx) => {
    const b = await load(tx, a, id);
    if (b.status === "PAID" && b.version === version + 1 && b.total === total)
      return;
    checkVersion(b.version, version);
    if (b.status !== "SUBMITTED")
      throw new RuleError("Il pagamento richiede una prenotazione inviata.");
    if (b.total !== total)
      throw new RuleError("Il totale è cambiato. Ricarica la pagina.");
    await updateState(tx, b, "PAID");
    await tx.paymentConfirmation.create({
      data: {
        bookingId: id,
        activeKey: id,
        amount: b.total,
        bankDate,
        reference: reference.slice(0, 200),
        notes: notes.slice(0, 1000),
        confirmedBy: a.id,
      },
    });
    await tx.booking.update({
      where: { id },
      data: { ticketsReleased: true, notificationSentAt: null },
    });
    for (const meal of b.meals.filter((m) => !m.tickets.length)) {
      const code = await newTicketCode(tx);
      await tx.ticket.create({
        data: { mealId: meal.id, activeKey: meal.id, code },
      });
    }
    await audit(tx, a, "PAGAMENTO_CONFERMATO", id, {
      amount: b.total,
      bankDate,
    });
  });
}
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
async function newTicketCode(tx: Tx) {
  for (let i = 0; i < 20; i++) {
    const code = Array.from(
      { length: 6 },
      () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
    ).join("");
    if (
      !(await tx.ticket.findUnique({ where: { code }, select: { id: true } }))
    )
      return code;
  }
  throw new RuleError("Impossibile generare un codice libero. Riprova.");
}
export async function revokePayment(
  a: Actor,
  id: string,
  version: number,
  reason: string,
) {
  requireStaff(a);
  reasonRequired(reason);
  return transaction(async (tx) => {
    const b = await load(tx, a, id);
    checkVersion(b.version, version);
    if (b.status !== "PAID")
      throw new RuleError("La prenotazione non è pagata.");
    if (b.meals.some((m) => m.collectedAt))
      throw new RuleError(
        "Sono presenti ritiri. La correzione richiede gestione esterna all’MVP.",
      );
    await updateState(tx, b, "SUBMITTED");
    await tx.booking.update({
      where: { id },
      data: { ticketsReleased: false, notificationSentAt: null },
    });
    const now = new Date();
    await tx.ticket.updateMany({
      where: { meal: { bookingId: id }, revokedAt: null },
      data: { revokedAt: now, activeKey: null },
    });
    await tx.paymentConfirmation.updateMany({
      where: { bookingId: id, revokedAt: null },
      data: { revokedAt: now, reason, activeKey: null },
    });
    await audit(tx, a, "PAGAMENTO_REVOCATO", id, { reason });
  });
}
export async function collectMeal(a: Actor, code: string, dayId: string) {
  requireStaff(a);
  return transaction(async (tx) => {
    const t = await tx.ticket.findUnique({
      where: { code: code.trim().toUpperCase() },
      include: { meal: { include: { booking: true } } },
    });
    if (!t || !t.meal || t.revokedAt || !t.meal.booking.ticketsReleased)
      throw new RuleError("Codice non valido o revocato.");
    await requireOwner(a, t.meal.booking, tx);
    if (t.meal.dayId !== dayId)
      throw new RuleError("Il tagliando è per un’altra giornata.");
    if (t.meal.collectedAt)
      throw new RuleError(
        "Pasto già ritirato il " + timeLabel(t.meal.collectedAt) + ".",
      );
    const r = await tx.meal.updateMany({
      where: { id: t.meal.id, collectedAt: null },
      data: { collectedAt: new Date(), collectedBy: a.id },
    });
    if (r.count !== 1) throw new RuleError("Pasto già ritirato.");
    await audit(tx, a, "RITIRO", t.meal.bookingId, { mealId: t.mealId });
  });
}
export async function undoCollection(a: Actor, mealId: string, reason: string) {
  requireStaff(a);
  reasonRequired(reason);
  return transaction(async (tx) => {
    const m = await tx.meal.findUniqueOrThrow({
      where: { id: mealId },
      include: { booking: true },
    });
    await requireOwner(a, m.booking, tx);
    if (!m.collectedAt) throw new RuleError("Il pasto non risulta ritirato.");
    await tx.meal.update({
      where: { id: mealId },
      data: { collectedAt: null, collectedBy: null },
    });
    await audit(tx, a, "RITIRO_ANNULLATO", m.bookingId, { mealId, reason });
  });
}
export async function paidBooking(a: Actor, id: string) {
  const b = await getBooking(a, id);
  if (!b.ticketsReleased)
    throw new RuleError("Tagliandi non ancora autorizzati dal gestore.");
  return b;
}

export async function releaseTickets(
  a: Actor,
  id: string,
  version: number,
  method: string,
) {
  requireStaff(a);
  if (!["POS", "CASH"].includes(method))
    throw new RuleError("Seleziona POS o contanti.");
  return transaction(async (tx) => {
    const b = await load(tx, a, id);
    checkVersion(b.version, version);
    if (b.status !== "SUBMITTED" || b.ticketsReleased)
      throw new RuleError("Ordine non disponibile per l’emissione.");
    await tx.booking.update({
      where: { id },
      data: {
        paymentMethod: method,
        ticketsReleased: true,
        notificationSentAt: null,
        version: { increment: 1 },
      },
    });
    for (const meal of b.meals)
      await tx.ticket.create({
        data: {
          mealId: meal.id,
          activeKey: meal.id,
          code: await newTicketCode(tx),
        },
      });
    await audit(tx, a, "TAGLIANDI_AUTORIZZATI", id, {
      method,
      amountDue: b.total,
    });
  });
}
