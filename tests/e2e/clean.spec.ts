import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

test("database pulito: società → evento pubblicato → menu → partecipanti anche senza randomUUID → disabilitazione", async ({
  browser,
}) => {
  mkdirSync("artifacts/screenshots", { recursive: true });
  const admin = await browser.newContext();
  const society = await browser.newContext();
  // Reproduce the exact missing API on a non-local HTTP origin.
  await society.addInitScript(() =>
    Object.defineProperty(crypto, "randomUUID", {
      value: undefined,
      configurable: true,
    }),
  );
  const a = await admin.newPage(),
    s = await society.newPage();
  const errors: string[] = [];
  s.on("pageerror", (e) => errors.push(e.message));
  await a.goto("/login");
  await a.getByLabel("Email", { exact: true }).fill("admin@example.test");
  await a.getByLabel("Password", { exact: true }).fill("Test-PastiGare-2026!");
  await a.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(a).toHaveURL(/\/admin$/);
  await expect(
    a.getByRole("heading", { name: "Il tuo primo evento" }),
  ).toBeVisible();
  await a.setViewportSize({ width: 1536, height: 1024 });
  await a.screenshot({
    path: "artifacts/screenshots/restyle-no-events-desktop.png",
    fullPage: true,
  });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({
    path: "artifacts/screenshots/restyle-no-events-mobile.png",
    fullPage: true,
  });
  expect(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  await a.setViewportSize({ width: 1280, height: 900 });
  await a.goto("/admin/settings");
  await expect(
    a.getByRole("button", { name: "Crea evento pubblicato" }),
  ).toBeEnabled();
  await a
    .locator(".section-tabs")
    .getByRole("link", { name: "Società e accessi", exact: true })
    .click();
  await a.getByLabel("Società", { exact: true }).fill("Società collaudo");
  await a.getByLabel("Referente", { exact: true }).fill("Referente collaudo");
  await a
    .getByLabel("Email di accesso", { exact: true })
    .fill("societa@example.test");
  await a.getByLabel("Password", { exact: true }).fill("Test-PastiGare-2026!");
  await a.getByRole("button", { name: "Crea società", exact: true }).click();
  await expect(
    a.getByRole("cell").filter({ hasText: "Società collaudo" }),
  ).toBeVisible();
  await expect(a.getByText(/Società creata/)).toBeVisible();
  await a.goto("/admin/mail-logs?status=error");
  await expect(
    a.getByRole("heading", { name: "Registro invii email" }),
  ).toBeVisible();
  await expect(a.getByRole("cell", { name: "Link password societa@example.test", exact: true })).toBeVisible();
  await expect(a.getByText(/Email non configurate: impostare/)).toBeVisible();
  const manager = await browser.newContext();
  const m = await manager.newPage();
  await m.goto("/login");
  await m.getByLabel("Email", { exact: true }).fill("gestore@example.test");
  await m.getByLabel("Password", { exact: true }).fill("Test-PastiGare-2026!");
  await m.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(m).toHaveURL(/\/admin$/);
  await expect(m.getByRole("link", { name: "Registro invii email", exact: true })).toHaveCount(0);
  await m.goto("/admin/mail-logs");
  await expect(m).toHaveURL(/\/admin$/);
  await expect(m.getByRole("heading", { name: "Registro invii email" })).toHaveCount(0);
  await manager.close();
  await a.setViewportSize({ width: 1536, height: 1024 });
  await a.screenshot({
    path: "artifacts/screenshots/mail-logs-desktop.png",
    fullPage: true,
  });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({
    path: "artifacts/screenshots/mail-logs-mobile.png",
    fullPage: true,
  });
  expect(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  await a.setViewportSize({ width: 1280, height: 900 });
  await a.goto("/admin/settings?section=societies");
  await a.getByRole("link", { name: "Eventi e menu", exact: true }).click();
  await a
    .getByLabel("Nome evento", { exact: true })
    .fill("Manifestazione da zero");
  await a
    .getByRole("combobox", { name: "Gestore assegnato", exact: true })
    .selectOption("clean-manager");
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  await a
    .getByLabel("Scadenza prenotazioni (ora italiana)", { exact: true })
    .fill(tomorrow + "T23:00");
  await a.getByLabel("Società collaudo", { exact: true }).check();
  await a
    .getByLabel("Intestatario conto", { exact: true })
    .fill("Conto di collaudo");
  await a
    .getByLabel("IBAN", { exact: true })
    .fill("IT00X0000000000000000000000");
  await expect(a.getByText(/Motivazione/)).toHaveCount(0);
  await a.getByRole("button", { name: "Crea evento pubblicato" }).click();
  await expect(a).toHaveURL(/event=/);
  const eventUrl = a.url();
  const image = await (
    await import("sharp")
  )
    .default({
      create: {
        width: 220,
        height: 80,
        channels: 4,
        background: { r: 20, g: 90, b: 75, alpha: 1 },
      },
    })
    .png()
    .toBuffer();
  await a
    .getByLabel("Immagine del logo")
    .setInputFiles({
      name: "evento.png",
      mimeType: "image/png",
      buffer: image,
    });
  await a.getByRole("button", { name: "Carica logo", exact: true }).click();
  await expect(
    a.getByRole("button", { name: "Sostituisci logo", exact: true }),
  ).toBeVisible();
  await expect(a.locator(".logo-preview")).toBeVisible();
  const logoUrl = await a.locator(".logo-preview").getAttribute("src");
  expect((await a.request.get(logoUrl!)).status()).toBe(200);
  await a
    .getByRole("heading", { name: "Logo dell’evento", exact: true })
    .scrollIntoViewIfNeeded();
  await a.setViewportSize({ width: 1536, height: 1024 });
  await a.screenshot({ path: "artifacts/screenshots/event-logo-desktop.png" });
  await a.setViewportSize({ width: 390, height: 844 });
  await a
    .getByRole("heading", { name: "Logo dell’evento", exact: true })
    .scrollIntoViewIfNeeded();
  await a.screenshot({ path: "artifacts/screenshots/event-logo-mobile.png" });
  expect(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  await a.setViewportSize({ width: 1280, height: 900 });
  await expect(
    a.getByText(/Evento pubblicato · 1 società associata/),
  ).toBeVisible();
  await expect(
    a.getByRole("link", { name: "Modifica evento", exact: true }),
  ).toBeVisible();
  await s.goto("/login");
  await s.getByLabel("Email", { exact: true }).fill("societa@example.test");
  await s.getByLabel("Password", { exact: true }).fill("Test-PastiGare-2026!");
  await s.getByRole("button", { name: "Accedi", exact: true }).click();
  await s.getByLabel("Telefono referente").fill("0123456789");
  await s.getByRole("button", { name: "Salva dati e continua" }).click();
  await expect(
    s.getByText("Menu in preparazione", { exact: true }),
  ).toBeVisible();
  await expect(
    s.getByRole("button", { name: "Crea prenotazione" }),
  ).toHaveCount(0);
  await a.getByLabel("Data", { exact: true }).fill(tomorrow);
  await a.getByLabel("Prezzo del pasto (€)", { exact: true }).fill("12");
  for (const [course, dish] of [
    ["Primo", "Lasagne"],
    ["Secondo", "Pollo"],
    ["Contorno", "Patate"],
    ["Dolce", "Crostata"],
  ])
    await a.getByLabel(`${course} · piatto 1`, { exact: true }).fill(dish);
  await a.getByRole("button", { name: "Salva giornata e menu" }).click();
  await expect(a.getByText("1 giornata", { exact: true })).toBeVisible();
  await s.reload();
  await s.getByRole("button", { name: "Crea prenotazione" }).click();
  await expect(s).toHaveURL(/bookings\//);
  await s.getByRole("button", { name: "Aggiungi partecipante" }).click();
  await s.getByLabel("Nome atleta 1", { exact: true }).fill("Giulia Bianchi");
  await s.getByRole("button", { name: "Duplica scelte" }).click();
  await s.getByLabel("Nome atleta 2", { exact: true }).fill("Marco Rossi");
  await s.getByRole("button", { name: "Salva bozza" }).click();
  await expect(
    s.getByText("Modifiche non salvate", { exact: true }),
  ).toHaveCount(0);
  await expect(
    s.getByRole("button", { name: "Invia prenotazione" }),
  ).toBeEnabled();
  await s.reload();
  await expect(s.getByLabel("Nome atleta 1", { exact: true })).toHaveValue(
    "Giulia Bianchi",
  );
  await expect(s.getByLabel("Nome atleta 2", { exact: true })).toHaveValue(
    "Marco Rossi",
  );
  await s.setViewportSize({ width: 390, height: 844 });
  await s.screenshot({
    path: "artifacts/screenshots/clean-participants-mobile.png",
    fullPage: true,
  });
  await a.goto(eventUrl);
  await a.getByRole("link", { name: "Modifica evento", exact: true }).click();
  await expect(
    a.getByRole("combobox", { name: "Disponibilità", exact: true }),
  ).toBeVisible();
  await a.screenshot({
    path: "artifacts/screenshots/event-edit-desktop.png",
    fullPage: true,
  });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({
    path: "artifacts/screenshots/event-edit-mobile.png",
    fullPage: true,
  });
  await a
    .getByRole("combobox", { name: "Disponibilità", exact: true })
    .selectOption("CLOSED");
  await a.getByRole("button", { name: "Salva evento", exact: true }).click();
  await expect(a.getByText(/Evento disabilitato ·/)).toBeVisible();
  await s.reload();
  await expect(s.getByText(/Le prenotazioni sono disabilitate/)).toBeVisible();
  await expect(
    s.getByRole("button", { name: "Aggiungi partecipante" }),
  ).toHaveCount(0);
  await a.getByRole("link", { name: "Modifica evento", exact: true }).click();
  await a
    .getByRole("combobox", { name: "Disponibilità", exact: true })
    .selectOption("PUBLISHED");
  await a.getByRole("button", { name: "Salva evento", exact: true }).click();
  await expect(a.getByText(/Evento pubblicato ·/)).toBeVisible();
  await s.reload();
  s.on("dialog", (d) => d.accept());
  await s.getByRole("button", { name: "Invia prenotazione" }).click();
  await expect(
    s.getByRole("heading", { name: "Bonifico", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  await admin.close();
  await society.close();
});
