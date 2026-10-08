import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import { randomUUID } from "node:crypto";
import { db } from "./db";
import { Actor, paidBooking, requireStaff, audit, transaction } from "./domain";
import { issueSocietyActivation } from "./settings";
import { ticketPdf } from "./pdf";
import { money } from "./format";
export function smtpConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_FROM);
}
export type MailContext = {
  actorId: string;
  kind: string;
  entityId: string;
  recipient: string;
};
export type MailResult = { ok: boolean; message: string; logId: string };
// Log only diagnostic fields: never the message body, activation URL or credentials.
export function mailDiagnostic(error: unknown) {
  const e =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : {};
  const details: Record<string, string | number> = {};
  for (const key of [
    "message",
    "code",
    "command",
    "responseCode",
    "response",
    "errno",
    "syscall",
  ])
    if (typeof e[key] === "string" || typeof e[key] === "number")
      details[key] = e[key] as string | number;
  if (!Object.keys(details).length)
    details.message = "Errore email non identificato";
  let value = JSON.stringify(details);
  for (const secret of [
    process.env.SMTP_PASSWORD,
    process.env.SMTP_USER,
    process.env.BETTER_AUTH_SECRET,
  ]) {
    if (!secret) continue;
    for (const variant of [
      secret,
      JSON.stringify(secret).slice(1, -1),
      Buffer.from(secret).toString("base64"),
    ])
      value = value.split(variant).join("[omesso]");
  }
  value = value
    .replace(/token=[a-z0-9%_-]+/gi, "token=[omesso]")
    .replace(/(AUTH (?:PLAIN|LOGIN)\s+)[a-z0-9+/=]+/gi, "$1[omesso]");
  return value.slice(0, 4000);
}
export async function logMailError(
  context: MailContext,
  error: unknown,
  logId = randomUUID(),
) {
  const diagnostic = mailDiagnostic(error);
  console.error("[mail]", {
    id: logId,
    ...context,
    status: "ERROR",
    diagnostic,
  });
  await saveLog(logId, context, "ERROR", diagnostic);
  return logId;
}
async function saveLog(
  id: string,
  context: MailContext,
  status: string,
  diagnostic = "",
) {
  try {
    await db.mailLog.create({ data: { id, ...context, status, diagnostic } });
  } catch (error) {
    console.error("[mail-log] Registro database non disponibile", {
      id,
      diagnostic: mailDiagnostic(error),
    });
  }
}
async function deliver(
  context: MailContext,
  build: () => Promise<Mail.Options>,
): Promise<MailResult> {
  const logId = randomUUID();
  let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
  try {
    if (!smtpConfigured())
      throw new Error("SMTP non configurato: impostare SMTP_HOST e SMTP_FROM.");
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      requireTLS: process.env.SMTP_SECURE !== "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
      connectionTimeout: 10000,
      socketTimeout: 20000,
    });
    const sent = await transport.sendMail({
      from: process.env.SMTP_FROM,
      to: context.recipient,
      ...(await build()),
    });
    if (!sent.accepted?.length)
      throw new Error("Destinatario non accettato dal server SMTP.");
    await saveLog(logId, context, "SENT");
    return { ok: true, message: "Email accettata dal server SMTP.", logId };
  } catch (error) {
    await logMailError(context, error, logId);
    return {
      ok: false,
      message: `Email non inviata. Consulta il Registro invii email (riferimento ${logId}) e riprova.`,
      logId,
    };
  } finally {
    transport?.close();
  }
}
export async function sendSocietyAccessMail(
  a: Actor,
  userId: string,
): Promise<MailResult> {
  requireStaff(a);
  // Authorize before logging or generating any link for this account.
  const { user, url, digest } = await issueSocietyActivation(a, userId);
  const sent = await deliver(
    {
      actorId: a.id,
      kind: "ACCESS",
      entityId: user.societyId!,
      recipient: user.email,
    },
    async () => ({
      subject: "My Food — scegli la password per " + user.society!.name,
      text: `${user.name},\n\nPer impostare la password di accesso a My Food apri questo link:\n${url}\n\nIl link è monouso e scade tra 24 ore. Un nuovo invio sostituisce il link precedente.\nAccedi con l’indirizzo ${user.email}.\n\nSe non hai richiesto questo accesso, contatta il gestore.`,
    }),
  );
  if (!sent.ok) {
    // Do not leave a usable link behind after a failed delivery.
    await db.activation.deleteMany({ where: { digest, usedAt: null } });
    return sent;
  }
  return {
    ...sent,
    message:
      "Link per scegliere la password inviato a " +
      user.email +
      ". Valido 24 ore.",
  };
}
export async function sendBookingMail(a: Actor, id: string) {
  requireStaff(a);
  const b = await paidBooking(a, id);
  const sent = await deliver(
    {
      actorId: a.id,
      kind: "TICKETS",
      entityId: id,
      recipient: b.society.email,
    },
    async () => ({
      subject:
        (b.status === "PAID" ? "Pagamento ricevuto" : "Tagliandi disponibili") +
        " — " +
        b.code,
      text:
        b.society.name +
        "\n\n" +
        (b.status === "PAID"
          ? "Confermiamo il ricevimento del pagamento di " +
            money(b.total) +
            "."
          : "Pagamento di " +
            money(b.total) +
            " da effettuare in sede tramite " +
            (b.paymentMethod === "POS" ? "POS" : "contanti") +
            ".") +
        "\nIn allegato i tagliandi per " +
        b.event.name +
        ".",
      attachments: [
        {
          filename: "tagliandi-" + b.code + ".pdf",
          content: Buffer.from(await ticketPdf(b)),
          contentType: "application/pdf",
        },
      ],
    }),
  );
  if (!sent.ok) return sent.message;
  try {
    await transaction(async (tx) => {
      await tx.booking.update({
        where: { id },
        data: { notificationSentAt: new Date() },
      });
      await audit(tx, a, "EMAIL_INVIATA", id, { recipient: b.society.email });
    });
  } catch (error) {
    const logId = await logMailError(
      {
        actorId: a.id,
        kind: "TICKETS_RECORD",
        entityId: id,
        recipient: b.society.email,
      },
      error,
    );
    return `Email accettata dal server SMTP, ma lo storico dell’ordine non è stato aggiornato. Consulta il Registro invii email (riferimento ${logId}) prima di reinviare.`;
  }
  return "Email e tagliandi inviati a " + b.society.email + ".";
}
