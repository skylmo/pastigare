import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import { spawn } from "node:child_process";

export function mailTransport() {
  return process.env.MAIL_TRANSPORT || "sendmail";
}
export function mailConfigured() {
  return (
    !!process.env.SMTP_FROM &&
    (mailTransport() === "sendmail" ||
      (mailTransport() === "smtp" && !!process.env.SMTP_HOST))
  );
}
export function mailTransportLabel() {
  return mailTransport() === "sendmail"
    ? "sendmail Enhance"
    : mailTransport() === "smtp"
      ? "SMTP"
      : "canale non valido";
}
export async function submitSendmail(
  message: Buffer,
  from: string,
  recipients: string[],
  launch: typeof spawn = spawn,
  timeoutMs = 20000,
) {
  if (
    !from ||
    !recipients.length ||
    [from, ...recipients].some(
      (value) => value.startsWith("-") || /[\r\n\0]/.test(value),
    )
  )
    throw new Error("Mittente o destinatario non valido per sendmail.");
  const binary = process.env.SENDMAIL_PATH || "/usr/sbin/sendmail";
  await new Promise<void>((resolve, reject) => {
    const child = launch(binary, ["-i", "-f", from, ...recipients], {
      shell: false,
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);
    // Drain stdout without logging message content or activation links.
    child.stdout.resume();
    child.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk.toString()).slice(-4000);
    });
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.stdin.on("error", (error) => {
      if ((error as NodeJS.ErrnoException).code === "EPIPE") return;
      clearTimeout(timer);
      child.kill("SIGKILL");
      reject(error);
    });
    child.once("close", (code, signal) => {
      clearTimeout(timer);
      if (timedOut)
        return reject(
          Object.assign(
            new Error("Sendmail non ha terminato entro il tempo previsto."),
            { code: "ETIMEDOUT", command: binary, stderr },
          ),
        );
      if (code !== 0)
        return reject(
          Object.assign(new Error("Invio sendmail non riuscito."), {
            code: "ESENDMAIL",
            exitCode: code,
            signal,
            command: binary,
            stderr,
          }),
        );
      resolve();
    });
    child.stdin.end(message);
  });
}
export async function sendConfiguredMail(
  options: Mail.Options,
  launch: typeof spawn = spawn,
) {
  if (!mailConfigured())
    throw new Error(
      mailTransport() === "smtp"
        ? "SMTP non configurato: impostare SMTP_HOST e SMTP_FROM."
        : "Email non configurate: impostare SMTP_FROM e MAIL_TRANSPORT (sendmail oppure smtp).",
    );
  if (mailTransport() === "sendmail") {
    const composer = nodemailer.createTransport({
      streamTransport: true,
      buffer: true,
      newline: "unix",
    });
    try {
      const prepared = await composer.sendMail(options);
      await submitSendmail(
        prepared.message as Buffer,
        prepared.envelope.from || "",
        prepared.envelope.to,
        launch,
      );
      return { accepted: prepared.envelope.to, messageId: prepared.messageId };
    } finally {
      composer.close();
    }
  }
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
    return await transport.sendMail(options);
  } finally {
    transport.close();
  }
}
