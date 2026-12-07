import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { db, ready } from "./db";
import { Actor, audit, RuleError, transaction } from "./domain";
import { Prisma } from "@prisma/client";

export async function registrationEvent(
  token: string,
  tx: Prisma.TransactionClient = db,
) {
  const event = token
    ? await tx.event.findUnique({
        where: { registrationToken: token },
        include: { manager: { select: { active: true } } },
      })
    : null;
  if (
    !event ||
    event.status !== "PUBLISHED" ||
    event.closesAt < new Date() ||
    !event.manager?.active
  )
    throw new RuleError(
      "Iscrizioni non disponibili. Contatta il gestore dell’evento.",
    );
  return event;
}

export async function getRegistrationEvent(token: string) {
  await ready();
  return registrationEvent(token);
}

export async function registerSocietyForEvent(token: string, input: unknown) {
  const data = z
    .object({
      name: z.string().trim().min(1).max(120),
      contact: z.string().trim().min(1).max(120),
      phone: z.string().trim().min(1).max(40),
      email: z
        .email()
        .max(200)
        .transform((v) => v.trim().toLowerCase()),
      password: z.string().min(8).max(128),
    })
    .parse(input);
  // Check before password hashing, then recheck inside the atomic operation.
  await getRegistrationEvent(token);
  const password = await hashPassword(data.password);
  return transaction(async (tx) => {
    const event = await registrationEvent(token, tx);
    if (await tx.user.findUnique({ where: { email: data.email } }))
      throw new RuleError(
        "Email già registrata. Usa «Ho già un accesso» per iscrivere la tua società.",
      );
    const society = await tx.society.create({
      data: {
        name: data.name,
        contact: data.contact,
        phone: data.phone,
        email: data.email,
        profileCompleted: true,
        managerId: event.managerId,
        events: { create: { eventId: event.id } },
      },
    });
    const id = randomUUID();
    const user = await tx.user.create({
      data: {
        id,
        name: data.contact,
        email: data.email,
        role: "SOCIETY",
        societyId: society.id,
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
    await audit(tx, user, "ISCRIZIONE_EVENTO", society.id, {
      eventId: event.id,
    });
    return user;
  });
}

export async function joinEvent(a: Actor, token: string) {
  if (a.role !== "SOCIETY" || !a.societyId)
    throw new RuleError(
      "Il link è riservato alle società. Usa un accesso società.",
    );
  const societyId = a.societyId;
  return transaction(async (tx) => {
    const event = await registrationEvent(token, tx);
    const user = await tx.user.findUnique({
      where: { id: a.id },
      include: { society: true },
    });
    if (
      !user?.active ||
      user.role !== "SOCIETY" ||
      user.societyId !== a.societyId ||
      !user.society?.active
    )
      throw new RuleError("Accesso disattivato. Contatta il gestore.");
    await tx.eventSociety.upsert({
      where: { eventId_societyId: { eventId: event.id, societyId } },
      create: { eventId: event.id, societyId },
      update: {},
    });
    await audit(tx, a, "ISCRIZIONE_EVENTO", societyId, { eventId: event.id });
  });
}
