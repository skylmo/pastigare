"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { currentUser, adminUser, staffUser } from "@/lib/session";
import * as domain from "@/lib/domain";
import * as settings from "@/lib/settings";
import { auth } from "@/lib/auth";
import { limit } from "@/lib/limits";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { redirect } from "next/navigation";
export type ActionResult = {
  ok: boolean;
  message: string;
  warning?: boolean;
  url?: string;
};
async function result(
  fn: () => Promise<string | void>,
  navigate = false,
): Promise<ActionResult> {
  try {
    const url = await fn();
    revalidatePath("/", "layout");
    if (url && navigate) redirect(url);
    return {
      ok: true,
      message: "Operazione completata.",
      ...(url ? { url } : {}),
    };
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("NEXT_REDIRECT")) throw e;
    if (e instanceof ZodError)
      return {
        ok: false,
        message:
          "Controlla i campi: " +
          e.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .slice(0, 3)
            .join("; "),
      };
    if (e instanceof Prisma.PrismaClientKnownRequestError)
      return {
        ok: false,
        message:
          e.code === "P2002"
            ? "Questo elemento esiste già."
            : "Dati cambiati o database occupato. Ricarica e riprova.",
      };
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Operazione non riuscita.",
    };
  }
}
export async function loginAction(
  _: ActionResult,
  f: FormData,
): Promise<ActionResult> {
  try {
    const h = await headers();
    limit("login:" + (h.get("x-real-ip") || "local"), 5);
    await auth.api.signInEmail({
      body: {
        email: String(f.get("email")),
        password: String(f.get("password")),
      },
      headers: h,
    });
    return { ok: true, message: "", url: "/" };
  } catch {
    return {
      ok: false,
      message:
        "Accesso non riuscito. Controlla email e password oppure attendi un minuto.",
    };
  }
}
export async function logoutAction() {
  await auth.api.signOut({ headers: await headers() });
}
export async function eventRegistrationAction(_: ActionResult, f: FormData) {
  return result(async () => {
    const h = await headers();
    limit("register:" + (h.get("x-real-ip") || "local"), 5);
    const registration = await import("@/lib/event-registration");
    const token = String(f.get("token") || "");
    await registration.getRegistrationEvent(token);
    const session = await auth.api.getSession({ headers: h });
    if (session) {
      await registration.joinEvent(await currentUser(true), token);
      return "/";
    }
    if (f.get("op") === "create") {
      if (f.get("password") !== f.get("confirm"))
        throw new Error("Le password non coincidono.");
      await registration.registerSocietyForEvent(token, Object.fromEntries(f));
      return "/login?registered=1";
    }
    const signedIn = await auth.api.signInEmail({
      body: {
        email: String(f.get("email") || "")
          .trim()
          .toLowerCase(),
        password: String(f.get("password") || ""),
      },
      headers: h,
    });
    const user = await import("@/lib/db").then(({ db }) =>
      db.user.findUniqueOrThrow({ where: { id: signedIn.user.id } }),
    );
    await registration.joinEvent(user, token);
    return "/";
  });
}
export async function deleteEventAction(_: ActionResult, f: FormData) {
  return result(async () => {
    await settings.deleteEvent(await adminUser(), String(f.get("eventId")));
    return "/admin/events";
  }, true);
}
export async function activateAction(_: ActionResult, f: FormData) {
  return result(async () => {
    const h = await headers();
    limit("activate:" + (h.get("x-real-ip") || "local"), 5);
    if (f.get("password") !== f.get("confirm"))
      throw new Error("Le password non coincidono.");
    await settings.activate(String(f.get("token")), String(f.get("password")));
    return "/login?activated=1";
  }, true);
}
export async function saveDraftAction(
  id: string,
  version: number,
  input: domain.DraftInput,
  reason: string,
) {
  return result(async () => {
    await domain.saveDraft(await currentUser(), id, version, input, reason);
  });
}
export async function operationAction(_: ActionResult, f: FormData) {
  return result(async () => {
    const a = await currentUser(),
      id = String(f.get("id")),
      version = Number(f.get("version")),
      reason = String(f.get("reason") || "");
    switch (String(f.get("op"))) {
      case "create": {
        const b = await domain.createBooking(
          a,
          String(f.get("eventId")),
          domain.isStaff(a) ? String(f.get("societyId")) : a.societyId!,
          reason,
        );
        return "/bookings/" + b.id;
      }
      case "submit":
        await domain.submitBooking(a, id, version, reason);
        break;
      case "reopen":
        await domain.reopenOrCancel(a, id, version, "DRAFT", reason);
        break;
      case "cancel":
        await domain.reopenOrCancel(a, id, version, "CANCELLED", reason);
        break;
      case "release":
        await domain.releaseTickets(
          a,
          id,
          version,
          String(f.get("paymentMethod")),
        );
        break;
      case "pay":
        await domain.confirmPayment(
          a,
          id,
          version,
          Number(f.get("total")),
          String(f.get("bankDate")),
          String(f.get("reference") || ""),
          String(f.get("notes") || ""),
        );
        break;
      case "revoke":
        await domain.revokePayment(a, id, version, reason);
        break;
      case "collect":
        limit("collect:" + a.id);
        await domain.collectMeal(
          a,
          String(f.get("code")),
          String(f.get("dayId")),
        );
        break;
      case "undo":
        await domain.undoCollection(a, id, reason);
        break;
      default:
        throw new Error("Operazione non valida.");
    }
  }, true);
}
export async function societyAction(_: ActionResult, f: FormData) {
  let delivery: { ok: boolean; message: string } | undefined;
  const op = String(f.get("op"));
  const saved = await result(async () => {
    const a = await staffUser();
    switch (String(f.get("op"))) {
      case "create": {
        limit("email:" + a.id, 10);
        const user = await settings.createSociety(
          a,
          String(f.get("name")),
          String(f.get("contact")),
          String(f.get("email")),
          String(f.get("password") || "") || undefined,
        );
        const { sendSocietyAccessMail } = await import("@/lib/mail");
        try {
          delivery = await sendSocietyAccessMail(a, user.id);
        } catch (error) {
          const { logMailError } = await import("@/lib/mail");
          const logId = await logMailError(
            {
              actorId: a.id,
              kind: "ACCESS",
              entityId: user.societyId!,
              recipient: user.email,
            },
            error,
          );
          delivery = {
            ok: false,
            message: `Email di accesso non inviata. Il dettaglio è disponibile all'amministratore nel Registro invii email (riferimento ${logId}). Dopo la verifica, usa Invia link password dalla società creata.`,
          };
        }
        break;
      }
      case "access": {
        limit("email:" + a.id, 10);
        const { sendSocietyAccessMail } = await import("@/lib/mail");
        try {
          delivery = await sendSocietyAccessMail(a, String(f.get("userId")));
        } catch (error) {
          if (error instanceof domain.RuleError) throw error;
          const { logMailError } = await import("@/lib/mail");
          const user = await (
            await import("@/lib/db")
          ).db.user.findUnique({ where: { id: String(f.get("userId")) } });
          const logId = await logMailError(
            {
              actorId: a.id,
              kind: "ACCESS",
              entityId: user?.societyId || "",
              recipient: user?.email || "",
            },
            error,
          );
          delivery = {
            ok: false,
            message: `Email di accesso non inviata. Il dettaglio è disponibile all'amministratore nel Registro invii email (riferimento ${logId}).`,
          };
        }
        break;
      }
      case "password":
        await settings.resetSocietyPassword(
          a,
          String(f.get("userId")),
          String(f.get("password")),
        );
        break;
      case "active":
        await settings.setSocietyActive(
          a,
          String(f.get("id")),
          f.get("active") === "true",
        );
        break;
      case "assign":
        await settings.assignSociety(
          a,
          String(f.get("id")),
          String(f.get("managerId") || ""),
        );
        break;
      case "delete":
        await settings.deleteSociety(a, String(f.get("id")));
        break;
      default:
        throw new Error("Operazione non valida.");
    }
  });
  if (!saved.ok || !delivery) return saved;
  return {
    ok: op === "create" || delivery.ok,
    warning: op === "create" && !delivery.ok,
    message: (op === "create" ? "Società creata. " : "") + delivery.message,
  };
}
export async function eventLogoAction(_: ActionResult, f: FormData) {
  return result(async () => {
    const { saveEventLogo } = await import("@/lib/event-logo");
    const file = f.get("logo");
    await saveEventLogo(
      await staffUser(),
      String(f.get("eventId")),
      file instanceof File ? file : null,
      f.get("remove") === "true",
    );
  });
}
export async function eventAction(_: ActionResult, f: FormData) {
  return result(async () => {
    const a = await adminUser();
    const entries = Object.fromEntries(f);
    if (!entries.id) delete entries.id;
    if (a.role !== "ADMIN") delete entries.managerId;
    const event = await settings.saveEvent(a, {
      ...entries,
      societyIds: f.getAll("societyIds").map(String),
    });
    const back = String(f.get("return") || "");
    return (
      "/admin/settings?event=" +
      event.id +
      "&saved=1" +
      (back.startsWith("/admin?") || back.startsWith("/admin/events?")
        ? "&return=" + encodeURIComponent(back)
        : "")
    );
  }, true);
}
export async function eventBankAction(_: ActionResult, f: FormData) {
  return result(async () => {
    await settings.saveEventBank(await staffUser(), Object.fromEntries(f));
  });
}
export async function eventSocietiesAction(_: ActionResult, f: FormData) {
  return result(async () => {
    await settings.associateSocieties(await staffUser(), {
      eventId: String(f.get("eventId") || ""),
      societyIds: f.getAll("societyIds").map(String),
    });
  });
}
export async function managerAction(_: ActionResult, f: FormData) {
  return result(async () => {
    const a = await adminUser();
    const id = String(f.get("id") || "");
    switch (String(f.get("op"))) {
      case "create":
        await settings.saveManager(a, Object.fromEntries(f));
        break;
      case "active":
        await settings.setManagerActive(a, id, f.get("active") === "true");
        break;
      case "password":
        await settings.resetManagerPassword(a, id, String(f.get("password")));
        break;
      default:
        throw new Error("Operazione non valida.");
    }
  });
}
export async function dayAction(input: unknown) {
  return result(async () => {
    await settings.saveDay(await staffUser(), input);
  });
}
export async function profileAction(_: ActionResult, f: FormData) {
  return result(async () => {
    const { saveProfile } = await import("@/lib/profile");
    await saveProfile(await currentUser(true), Object.fromEntries(f));
    return "/";
  }, true);
}
export async function emailAction(
  _: ActionResult,
  f: FormData,
): Promise<ActionResult> {
  const a = await staffUser();
  limit("email:" + a.id, 10);
  const { sendBookingMail } = await import("@/lib/mail");
  try {
    const message = await sendBookingMail(a, String(f.get("id")));
    revalidatePath("/", "layout");
    return { ok: message.startsWith("Email e tagliandi inviati"), message };
  } catch (error) {
    if (error instanceof domain.RuleError)
      return { ok: false, message: error.message };
    const { logMailError } = await import("@/lib/mail");
    const logId = await logMailError(
      {
        actorId: a.id,
        kind: "TICKETS",
        entityId: String(f.get("id")),
        recipient: "",
      },
      error,
    );
    return {
      ok: false,
      message: `Invio non disponibile. Il dettaglio è disponibile all'amministratore nel Registro invii email (riferimento ${logId}).`,
    };
  }
}
