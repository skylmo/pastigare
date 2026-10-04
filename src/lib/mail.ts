import nodemailer from "nodemailer";
import { db } from "./db";
import { Actor, paidBooking, requireStaff, audit, transaction } from "./domain";
import { ticketPdf } from "./pdf";
import { money } from "./format";
export function smtpConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_FROM);
}
export async function sendBookingMail(a: Actor, id: string) {
  requireStaff(a);
  const b = await paidBooking(a, id);
  if (!smtpConfigured())
    return "SMTP non configurato: email non inviata. I tagliandi sono disponibili per il download.";
  const transport = nodemailer.createTransport({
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
  try {
    const sent = await transport.sendMail({
      from: process.env.SMTP_FROM,
      to: b.society.email,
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
    });
    if (!sent.accepted?.length) throw new Error("Destinatario non accettato");
    await transaction(async (tx) => {
      await tx.booking.update({
        where: { id },
        data: { notificationSentAt: new Date() },
      });
      await audit(tx, a, "EMAIL_INVIATA", id, { recipient: b.society.email });
    });
    return "Email e tagliandi inviati a " + b.society.email + ".";
  } catch {
    return "Operazione salvata, ma email non inviata. Verifica SMTP e riprova con Invia email e tagliandi.";
  } finally {
    transport.close();
  }
}
