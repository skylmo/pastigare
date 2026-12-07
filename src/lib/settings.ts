import { randomBytes, randomUUID, createHash } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { db } from "./db";
import {
  Actor,
  audit,
  requireAdmin,
  requireStaff,
  requireEventAccess,
  societyScope,
  RuleError,
  transaction,
} from "./domain";
import { localRomeToUtc } from "./format";
import { Prisma } from "@prisma/client";
// Society credentials affect every event using that account. Shared accounts
// are administered centrally; a manager controls only their own accounts.
async function requireSocietyControl(
  tx: Prisma.TransactionClient,
  a: Actor,
  id: string,
) {
  requireStaff(a);
  const society = await tx.society.findUnique({
    where: { id },
    include: { events: { include: { event: true } } },
  });
  if (
    !society ||
    (a.role !== "ADMIN" &&
      (society.managerId !== a.id ||
        society.events.some((x) => x.event.managerId !== a.id)))
  )
    throw new RuleError(
      "Accesso della società gestibile solo dall’admin o dal gestore proprietario esclusivo.",
    );
}
export async function saveManager(a: Actor, input: unknown) {
  requireAdmin(a);
  const data = z
    .object({
      name: z.string().trim().min(1).max(120),
      email: z.email().max(200),
      password: z.string().min(8).max(128),
    })
    .parse(input);
  const password = await hashPassword(data.password);
  return transaction(async (tx) => {
    const id = randomUUID();
    const user = await tx.user.create({
      data: {
        id,
        name: data.name,
        email: data.email.toLowerCase(),
        role: "MANAGER",
        emailVerified: true,
        accounts: {
          create: {
            id: randomUUID(),
            accountId: id,
            providerId: "credential",
            password,
          },
        },
      },
    });
    await audit(tx, a, "GESTORE_CREATO", user.id);
    return user;
  });
}
export async function setManagerActive(a: Actor, id: string, active: boolean) {
  requireAdmin(a);
  return transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id } });
    if (user?.role !== "MANAGER")
      throw new RuleError("Gestore non disponibile.");
    await tx.user.update({ where: { id }, data: { active } });
    if (!active) await tx.session.deleteMany({ where: { userId: id } });
    await audit(tx, a, active ? "GESTORE_ATTIVATO" : "GESTORE_DISATTIVATO", id);
  });
}
export async function resetManagerPassword(
  a: Actor,
  id: string,
  password: string,
) {
  requireAdmin(a);
  validateManagedPassword(password);
  const hash = await hashPassword(password);
  return transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id } });
    if (user?.role !== "MANAGER")
      throw new RuleError("Gestore non disponibile.");
    await tx.account.upsert({
      where: {
        providerId_accountId: { providerId: "credential", accountId: id },
      },
      create: {
        id: randomUUID(),
        userId: id,
        accountId: id,
        providerId: "credential",
        password: hash,
      },
      update: { password: hash },
    });
    await tx.session.deleteMany({ where: { userId: id } });
    await tx.activation.deleteMany({ where: { userId: id } });
    await audit(tx, a, "PASSWORD_GESTORE_REIMPOSTATA", id);
  });
}
export async function assignSociety(a: Actor, id: string, managerId: string) {
  requireAdmin(a);
  return transaction(async (tx) => {
    if (
      managerId &&
      !(await tx.user.findFirst({
        where: { id: managerId, role: "MANAGER", active: true },
      }))
    )
      throw new RuleError("Seleziona un gestore attivo.");
    await tx.society.update({
      where: { id },
      data: { managerId: managerId || null },
    });
    await audit(tx, a, "GESTORE_SOCIETA_ASSEGNATO", id, {
      managerId: managerId || null,
    });
  });
}
export async function issueActivation(a: Actor, userId: string) {
  requireAdmin(a);
  const token = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(token).digest("hex");
  await transaction(async (tx) => {
    await tx.activation.deleteMany({ where: { userId, usedAt: null } });
    await tx.activation.create({
      data: { userId, digest, expiresAt: new Date(Date.now() + 86400000) },
    });
    await audit(tx, a, "LINK_ACCESSO", userId);
  });
  return `${process.env.BETTER_AUTH_URL}/activate?token=${token}`;
}
// A reset link does not change existing credentials until the recipient uses it.
export async function issueSocietyActivation(a: Actor, userId: string) {
  requireStaff(a);
  let base: URL | undefined;
  const token = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(token).digest("hex");
  const user = await transaction(async (tx) => {
    const u = await tx.user.findUnique({
      where: { id: userId },
      include: { society: true },
    });
    if (
      !u ||
      u.role !== "SOCIETY" ||
      !u.societyId ||
      !u.active ||
      !u.society?.active
    )
      throw new RuleError("Referente non disponibile o accesso disattivato.");
    await requireSocietyControl(tx, a, u.societyId);
    base = new URL(process.env.BETTER_AUTH_URL || "");
    if (
      !["http:", "https:"].includes(base.protocol) ||
      base.username ||
      base.password
    )
      throw new Error(
        "Configura BETTER_AUTH_URL con l’indirizzo pubblico del sito.",
      );
    await tx.activation.deleteMany({ where: { userId, usedAt: null } });
    await tx.activation.create({
      data: { userId, digest, expiresAt: new Date(Date.now() + 86400000) },
    });
    await audit(tx, a, "LINK_ACCESSO_SOCIETA", u.societyId);
    return u;
  });
  const url = new URL("/activate", base!);
  url.searchParams.set("token", token);
  return { user, url: url.toString(), digest };
}
export async function activate(token: string, password: string) {
  validateManagedPassword(password);
  const digest = createHash("sha256").update(token).digest("hex");
  const passwordHash = await hashPassword(password);
  return transaction(async (tx) => {
    const activation = await tx.activation.findUnique({
      where: { digest },
      include: { user: { include: { society: true } } },
    });
    if (
      !activation ||
      activation.usedAt ||
      activation.expiresAt < new Date() ||
      !activation.user.active ||
      (activation.user.society && !activation.user.society.active)
    )
      throw new RuleError(
        "Link scaduto o già utilizzato. Richiedine uno nuovo al gestore.",
      );
    const r = await tx.activation.updateMany({
      where: { id: activation.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (r.count !== 1) throw new RuleError("Link già utilizzato.");
    await tx.account.upsert({
      where: {
        providerId_accountId: {
          providerId: "credential",
          accountId: activation.userId,
        },
      },
      create: {
        id: randomUUID(),
        userId: activation.userId,
        providerId: "credential",
        accountId: activation.userId,
        password: passwordHash,
      },
      update: { password: passwordHash },
    });
    await tx.user.update({
      where: { id: activation.userId },
      data: { emailVerified: true },
    });
    await tx.session.deleteMany({ where: { userId: activation.userId } });
  });
}
export async function createSociety(
  a: Actor,
  name: string,
  contact: string,
  email: string,
  password: string = randomBytes(32).toString("hex"),
) {
  requireStaff(a);
  validateManagedPassword(password);
  const passwordHash = await hashPassword(password);
  const data = z
    .object({
      name: z.string().trim().min(1).max(120),
      contact: z.string().trim().min(1).max(120),
      email: z.email().max(200),
    })
    .parse({ name, contact, email: email.toLowerCase().trim() });
  const user = await transaction(async (tx) => {
    const s = await tx.society.create({
      data: { ...data, managerId: a.role === "MANAGER" ? a.id : null },
    });
    const u = await tx.user.create({
      data: {
        id: randomUUID(),
        name: data.contact,
        email: data.email,
        societyId: s.id,
        emailVerified: true,
      },
    });
    await tx.account.create({
      data: {
        id: randomUUID(),
        userId: u.id,
        accountId: u.id,
        providerId: "credential",
        password: passwordHash,
      },
    });
    await audit(tx, a, "SOCIETA_CREATA", s.id);
    return u;
  });
  return user;
}
function validateManagedPassword(password: string) {
  if (password.length < 8 || password.length > 128)
    throw new RuleError("Scegli una password da 8 a 128 caratteri.");
}
export async function deleteSociety(a: Actor, id: string) {
  requireAdmin(a);
  return transaction(async (tx) => {
    const society = await tx.society.findUnique({ where: { id } });
    if (!society) throw new RuleError("Società non disponibile.");
    const bookingIds = (
      await tx.booking.findMany({
        where: { societyId: id },
        select: { id: true },
      })
    ).map((b) => b.id);
    await tx.ticket.deleteMany({
      where: { meal: { bookingId: { in: bookingIds } } },
    });
    await tx.meal.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await tx.participant.deleteMany({
      where: { bookingId: { in: bookingIds } },
    });
    await tx.paymentConfirmation.deleteMany({
      where: { bookingId: { in: bookingIds } },
    });
    await tx.booking.deleteMany({ where: { societyId: id } });
    await tx.user.deleteMany({ where: { societyId: id, role: "SOCIETY" } });
    await tx.society.delete({ where: { id } });
    await audit(tx, a, "SOCIETA_CANCELLATA", id, {
      name: society.name,
      bookingIds,
    });
  });
}
export async function deleteEvent(a: Actor, id: string) {
  requireAdmin(a);
  return transaction(async (tx) => {
    const event = await requireEventAccess(tx, a, id);
    if (await tx.eventSociety.count({ where: { eventId: id } }))
      throw new RuleError(
        "Rimuovi le società associate prima di cancellare l’evento.",
      );
    if (await tx.booking.count({ where: { eventId: id } }))
      throw new RuleError(
        "L’evento contiene ordini storici e non può essere cancellato. Puoi disabilitarlo.",
      );
    await tx.eventDay.deleteMany({ where: { eventId: id } });
    await tx.event.delete({ where: { id } });
    await audit(tx, a, "EVENTO_CANCELLATO", id, { name: event.name });
  });
}
export async function resetSocietyPassword(
  a: Actor,
  userId: string,
  password: string,
) {
  requireStaff(a);
  validateManagedPassword(password);
  const passwordHash = await hashPassword(password);
  await transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (user?.societyId) await requireSocietyControl(tx, a, user.societyId);
    if (!user || user.role !== "SOCIETY")
      throw new RuleError("Referente non disponibile.");
    await tx.account.upsert({
      where: {
        providerId_accountId: { providerId: "credential", accountId: userId },
      },
      create: {
        id: randomUUID(),
        userId,
        accountId: userId,
        providerId: "credential",
        password: passwordHash,
      },
      update: { password: passwordHash },
    });
    await tx.session.deleteMany({ where: { userId } });
    await tx.activation.deleteMany({ where: { userId } });
    await audit(tx, a, "PASSWORD_REIMPOSTATA", user.societyId!);
  });
}
export async function setSocietyActive(a: Actor, id: string, active: boolean) {
  requireStaff(a);
  await transaction(async (tx) => {
    await requireSocietyControl(tx, a, id);
    await tx.society.update({ where: { id }, data: { active } });
    await tx.user.updateMany({ where: { societyId: id }, data: { active } });
    if (!active)
      await tx.session.deleteMany({ where: { user: { societyId: id } } });
    await audit(tx, a, active ? "SOCIETA_ATTIVATA" : "SOCIETA_DISATTIVATA", id);
  });
}
export const eventSchema = z.object({
  id: z.string().optional(),
  managerId: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000),
  closesAt: z.string(),
  status: z.enum(["DRAFT", "PUBLISHED", "CLOSED"]).default("PUBLISHED"),
  societyIds: z.array(z.string().min(1)),
  accountHolder: z.string().trim().max(150),
  iban: z
    .string()
    .trim()
    .max(34)
    .refine((v) => !v || v.replace(/\s/g, "").length >= 15, "IBAN non valido."),
  instructions: z.string().max(1000),
});
export async function saveEvent(a: Actor, input: unknown) {
  requireAdmin(a);
  const { id, managerId, closesAt, societyIds, ...rest } =
    eventSchema.parse(input);
  const data = {
    ...rest,
    iban: rest.iban.replace(/\s/g, "").toUpperCase(),
    closesAt: localRomeToUtc(closesAt),
    status: rest.status,
  };
  if (!id && data.closesAt <= new Date())
    throw new RuleError("Scegli una scadenza delle prenotazioni futura.");
  return transaction(async (tx) => {
    const existingEvent = id ? await requireEventAccess(tx, a, id) : undefined;
    if (!id) requireAdmin(a);
    if (a.role !== "ADMIN" && managerId !== undefined)
      throw new RuleError("Solo l’admin può assegnare il gestore.");
    if ((!id || managerId !== undefined) && !managerId)
      throw new RuleError("Assegna un gestore all’evento.");
    if (
      managerId &&
      !(await tx.user.findFirst({
        where: {
          id: managerId,
          role: "MANAGER",
          ...(existingEvent?.managerId === managerId ? {} : { active: true }),
        },
      }))
    )
      throw new RuleError("Seleziona un gestore attivo.");
    const selected = [...new Set(societyIds)];
    if (
      (await tx.society.count({
        where: { id: { in: selected }, ...societyScope(a) },
      })) !== selected.length
    )
      throw new RuleError("Una delle società selezionate non è disponibile.");
    const event = id
      ? await tx.event.update({
          where: { id },
          data: {
            ...data,
            ...(managerId !== undefined
              ? { managerId: managerId || null }
              : {}),
          },
        })
      : await tx.event.create({
          data: { ...data, managerId, opensAt: new Date() },
        });
    await tx.eventSociety.deleteMany({
      where: { eventId: event.id, societyId: { notIn: selected } },
    });
    for (const societyId of selected)
      await tx.eventSociety.upsert({
        where: { eventId_societyId: { eventId: event.id, societyId } },
        create: { eventId: event.id, societyId },
        update: {},
      });
    await audit(tx, a, "EVENTO_SALVATO", event.id, {
      status: event.status,
      managerId: event.managerId,
      societyIds: selected,
    });
    return event;
  });
}
export async function saveEventBank(a: Actor, input: unknown) {
  requireStaff(a);
  const { eventId, ...data } = eventSchema
    .pick({ accountHolder: true, iban: true, instructions: true })
    .extend({ eventId: z.string().min(1) })
    .parse(input);
  return transaction(async (tx) => {
    await requireEventAccess(tx, a, eventId);
    await tx.event.update({
      where: { id: eventId },
      data: {
        ...data,
        iban: data.iban.replace(/\s/g, "").toUpperCase(),
      },
    });
    await audit(tx, a, "BONIFICO_EVENTO_SALVATO", eventId);
  });
}
export async function associateSocieties(a: Actor, input: unknown) {
  requireStaff(a);
  const { eventId, societyIds } = z
    .object({
      eventId: z.string().min(1),
      societyIds: z.array(z.string().min(1)),
    })
    .parse(input);
  return transaction(async (tx) => {
    await requireEventAccess(tx, a, eventId);
    const selected = [...new Set(societyIds)];
    if (
      (await tx.society.count({
        where: { id: { in: selected }, ...societyScope(a) },
      })) !== selected.length
    )
      throw new RuleError("Una delle società selezionate non è disponibile.");
    await tx.eventSociety.deleteMany({
      where: { eventId, societyId: { notIn: selected } },
    });
    for (const societyId of selected)
      await tx.eventSociety.upsert({
        where: { eventId_societyId: { eventId, societyId } },
        create: { eventId, societyId },
        update: {},
      });
    await audit(tx, a, "SOCIETA_EVENTO_ASSOCIATE", eventId, {
      societyIds: selected,
    });
  });
}
export const daySchema = z.object({
  id: z.string().optional(),
  eventId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().max(200),
  price: z.number().int().min(1).max(100000),
  categories: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        required: z.boolean(),
        options: z.array(z.string().trim().min(1).max(160)).min(1).max(30),
      }),
    )
    .min(1)
    .max(10),
});
export async function saveDay(a: Actor, input: unknown) {
  requireStaff(a);
  const { id, categories, ...data } = daySchema.parse(input);
  if (
    ["Primo", "Secondo", "Contorno", "Dolce"].some(
      (name) => !categories.some((c) => c.name === name),
    )
  )
    throw new RuleError(
      "Completa primo, secondo, contorno e dolce con almeno un piatto ciascuno.",
    );
  if (
    new Date(data.date + "T12:00:00Z").toISOString().slice(0, 10) !== data.date
  )
    throw new RuleError("Data non valida.");
  return transaction(async (tx) => {
    await requireEventAccess(tx, a, data.eventId);
    if (id) {
      const old = await tx.eventDay.findUniqueOrThrow({ where: { id } });
      if (old.eventId !== data.eventId)
        throw new RuleError("Giornata non valida.");
      if (old.locked)
        throw new RuleError(
          "Menu e prezzo bloccati: esistono prenotazioni inviate.",
        );
      if (
        old.date !== data.date &&
        (await tx.meal.count({ where: { dayId: id } }))
      )
        throw new RuleError(
          "Non cambiare la data di una giornata già usata in una bozza.",
        );
    }
    if (
      new Set(categories.map((c) => c.name)).size !== categories.length ||
      categories.some(
        (c) =>
          new Set(c.options.map((o) => o.toLowerCase())).size !==
          c.options.length,
      )
    )
      throw new RuleError("Categorie e opzioni devono avere nomi distinti.");
    const day = id
      ? await tx.eventDay.update({ where: { id }, data })
      : await tx.eventDay.create({ data });
    const previous = await tx.menuCategory.findMany({
      where: { dayId: day.id },
      include: { options: true },
    });
    for (const old of previous) {
      const replacement = categories.find((c) => c.name === old.name);
      for (const option of old.options)
        if (!replacement?.options.includes(option.name)) {
          if (await tx.mealChoice.count({ where: { optionId: option.id } }))
            throw new RuleError(
              "Non puoi rimuovere o rinominare un piatto già utilizzato.",
            );
          await tx.menuOption.delete({ where: { id: option.id } });
        }
      if (!replacement) await tx.menuCategory.delete({ where: { id: old.id } });
    }
    for (const [position, c] of categories.entries()) {
      const old = previous.find((x) => x.name === c.name);
      const category = old
        ? await tx.menuCategory.update({
            where: { id: old.id },
            data: { required: c.required, position },
          })
        : await tx.menuCategory.create({
            data: {
              dayId: day.id,
              name: c.name,
              required: c.required,
              position,
            },
          });
      for (const name of c.options)
        if (!old?.options.some((o) => o.name === name))
          await tx.menuOption.create({
            data: { categoryId: category.id, name },
          });
    }
    await audit(tx, a, "GIORNATA_SALVATA", day.id);
    return day;
  });
}
