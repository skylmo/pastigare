import { test, expect, Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
async function login(page: Page, email: string) {
  await page.setExtraHTTPHeaders({
    "x-real-ip": "e2e-" + Date.now() + Math.random(),
  });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Test-PastiGare-2026!");
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
}
test("società → invio → bonifico → PDF → ritiro; desktop e telefono", async ({
  browser,
}) => {
  mkdirSync("artifacts/screenshots", { recursive: true });
  const society = await browser.newContext(),
    admin = await browser.newContext();
  const s = await society.newPage(),
    a = await admin.newPage();
  s.on("dialog", (dialog) => dialog.accept());
  a.on("dialog", (dialog) => dialog.accept());
  await login(s, "societa@example.test");
  await expect(s).toHaveURL(/profile/);
  await expect(s.getByLabel("Ragione sociale", { exact: true })).toHaveCount(0);
  await s.getByLabel("Telefono referente").fill("0123456789");
  await s.getByRole("button", { name: "Salva dati e continua" }).click();
  await s.getByRole("button", { name: "Crea prenotazione" }).click();
  await expect(s).toHaveURL(/bookings\//);
  const url = s.url(),
    id = url.split("/").pop();
  await s.getByRole("button", { name: "Aggiungi partecipante" }).click();
  await s.getByLabel("Nome atleta 1", { exact: true }).fill("Giulia Bianchi");
  await s
    .getByLabel("Primo atleta 1", { exact: true })
    .selectOption({ label: "Pasta al pomodoro" });
  for (const course of ["Secondo", "Contorno", "Dolce"])
    await s
      .getByLabel(`${course} atleta 1`, { exact: true })
      .selectOption({ label: "Nessuna scelta" });
  await expect(s.getByText("Totale ordine:")).toContainText("12,00");
  await s
    .getByLabel("Note alimentari atleta 1")
    .fill("Intolleranza al lattosio");
  await expect(
    s.getByRole("button", { name: "Invia prenotazione" }),
  ).toBeDisabled();
  await expect(s.getByLabel("Ragione sociale", { exact: true })).toHaveCount(0);
  await s.getByLabel("Richiedo la fattura per questo ordine").check();
  await s
    .getByLabel("Ragione sociale", { exact: true })
    .fill("ASD Fattura Test");
  await s.getByLabel("Partita IVA", { exact: true }).fill("12345678901");
  await s
    .getByLabel("Indirizzo di fatturazione", { exact: true })
    .fill("Via Roma 1");
  await s.getByLabel("SDI / Codice univoco", { exact: false }).fill("0000000");
  await s.getByRole("button", { name: "Salva bozza" }).click();
  await expect(
    s.getByText("Modifiche non salvate", { exact: true }),
  ).toHaveCount(0);
  await s.reload();
  await expect(s.getByLabel("Nome atleta 1", { exact: true })).toHaveValue(
    "Giulia Bianchi",
  );
  await expect(s.getByLabel("Note alimentari atleta 1")).toHaveValue(
    "Intolleranza al lattosio",
  );
  for (const course of ["Secondo", "Contorno", "Dolce"])
    await expect(
      s.getByLabel(`${course} atleta 1`, { exact: true }),
    ).toHaveValue("__no_choice__");
  await expect(s.getByText("Totale ordine:")).toContainText("12,00");
  await s.screenshot({
    path: "artifacts/screenshots/booking-desktop.png",
    fullPage: true,
  });
  await s.setViewportSize({ width: 390, height: 844 });
  await s.screenshot({
    path: "artifacts/screenshots/booking-mobile.png",
    fullPage: true,
  });
  expect(
    await s.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await s
    .getByRole("button", { name: "Invia prenotazione", exact: true })
    .click();
  await expect(
    s.getByText("Tagliandi disponibili dopo la conferma del bonifico."),
  ).toBeVisible();
  expect((await s.request.get(`/api/bookings/${id}/tickets`)).status()).toBe(
    403,
  );
  await login(a, "gestore@example.test");
  await a.goto(url);
  await a
    .getByText("Fatturazione dell’ordine · Fattura richiesta", { exact: true })
    .click();
  await expect(a.getByText("ASD Fattura Test", { exact: true })).toBeVisible();
  await a.screenshot({
    path: "artifacts/screenshots/payment-received-desktop.png",
    fullPage: true,
  });
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({
    path: "artifacts/screenshots/payment-received-mobile.png",
    fullPage: true,
  });
  expect(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  await a.setViewportSize({ width: 1280, height: 900 });
  await a
    .getByRole("button", { name: "Segna pagamento ricevuto", exact: true })
    .click();
  await expect(
    a.getByRole("heading", { name: "Tagliandi", exact: true }),
  ).toBeVisible();
  await s.reload();
  await expect(
    s.getByRole("heading", { name: "Tagliandi", exact: true }),
  ).toBeVisible();
  await expect(
    s.locator(".ticket").getByText("Secondo: Nessuna scelta", { exact: true }),
  ).toBeVisible();
  const response = await s.request.get(`/api/bookings/${id}/tickets`);
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const bytes = await response.body();
  expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
  const download = s.waitForEvent("download");
  await s.getByRole("link", { name: "Scarica tagliandi PDF" }).click();
  await (await download).saveAs("artifacts/tagliandi.pdf");
  const code = (await s.locator(".ticket-code").first().innerText()).trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  await a.goto("/admin/pickup");
  await a.getByLabel("Codice o partecipante").fill(code);
  await a.getByRole("button", { name: "Cerca", exact: true }).click();
  await expect(
    a.getByRole("button", { name: "Segna come ritirato" }),
  ).toBeVisible();
  await a.screenshot({
    path: "artifacts/screenshots/pickup-desktop.png",
    fullPage: true,
  });
  const sheet = a.waitForEvent("download");
  await a
    .getByRole("link", { name: "Stampa elenco con codici di verifica" })
    .click();
  await (await sheet).saveAs("artifacts/ritiri.pdf");
  await a.getByRole("button", { name: "Segna come ritirato" }).click();
  await expect(a.getByText("Ritirato", { exact: true })).toBeVisible();
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({
    path: "artifacts/screenshots/pickup-mobile.png",
    fullPage: true,
  });
  expect(
    await a.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await a.goto(url);
  await a.getByText("Correzioni amministrative", { exact: true }).click();
  await a.getByLabel("Motivazione", { exact: true }).fill("Pagamento errato");
  await a.getByRole("button", { name: "Revoca conferma pagamento" }).click();
  await expect(
    a.getByText("Sono presenti ritiri.", { exact: false }),
  ).toBeVisible();
  await s.goto("/admin");
  await expect(s).toHaveURL(process.env.BETTER_AUTH_URL + "/");
  await s
    .getByRole("button", { name: "Aggiungi un ordine", exact: true })
    .click();
  await expect(s).toHaveURL(/bookings\//);
  const secondUrl = s.url();
  expect(secondUrl).not.toBe(url);
  await s.getByRole("button", { name: "Aggiungi partecipante" }).click();
  await s.getByLabel("Nome atleta 1", { exact: true }).fill("Marco Rossi");
  await s
    .getByLabel("Primo atleta 1", { exact: true })
    .selectOption({ label: "Riso alle verdure" });
  await s
    .getByLabel("Secondo atleta 1", { exact: true })
    .selectOption({ label: "Frittata con insalata" });
  await s.getByRole("button", { name: "Salva bozza" }).click();
  await expect(
    s.getByText("Modifiche non salvate", { exact: true }),
  ).toHaveCount(0);
  await s
    .getByRole("button", { name: "Invia prenotazione", exact: true })
    .click();
  await expect(
    s.getByText("Tagliandi disponibili dopo la conferma del bonifico."),
  ).toBeVisible();
  await a.goto(secondUrl);
  await a
    .getByRole("button", { name: "Segna pagamento ricevuto", exact: true })
    .click();
  await expect(
    a.getByRole("heading", { name: "Tagliandi", exact: true }),
  ).toBeVisible();
  await s.goto(url);
  await expect(s.locator(".ticket-code").first()).toHaveText(code);
  await s.goto("/");
  const allDownload = s.waitForEvent("download");
  await s.getByRole("link", { name: "Tutti i tagliandi PDF" }).click();
  await (await allDownload).saveAs("artifacts/tutti-ordini.pdf");
  await s.screenshot({
    path: "artifacts/screenshots/orders-mobile.png",
    fullPage: true,
  });
  await society.close();
  await admin.close();
});

test("password gestita dal gestore, reset e isolamento degli ordini", async ({
  browser,
}) => {
  const admin = await browser.newContext(),
    society = await browser.newContext();
  const a = await admin.newPage(),
    s = await society.newPage();
  a.on("dialog", (d) => d.accept());
  await login(a, "gestore@example.test");
  await a.goto("/admin");
  const bookingLink = await a
    .getByRole("link", { name: "Atletica Aurora (demo)", exact: true })
    .first()
    .getAttribute("href");
  await a.goto("/admin/settings?section=societies");
  await a.getByText("Aggiungi società", { exact: true }).click();
  await a.getByLabel("Società", { exact: true }).fill("Società seconda");
  await a.getByLabel("Referente", { exact: true }).fill("Altro referente");
  await a
    .getByLabel("Email di accesso", { exact: true })
    .fill("seconda@example.test");
  await a.getByLabel("Password", { exact: true }).fill("Test-PastiGare-2026!");
  await a.getByRole("button", { name: "Crea società", exact: true }).click();
  await expect(
    a.getByRole("cell", { name: "Società seconda", exact: false }),
  ).toBeVisible();
  await login(s, "seconda@example.test");
  await s.getByLabel("Telefono referente").fill("0123456789");
  await s.getByRole("button", { name: "Salva dati e continua" }).click();
  await expect(s).not.toHaveURL(/profile/);
  const id = new URL(bookingLink!, "http://localhost").pathname
    .split("/")
    .pop();
  expect(
    (await s.request.get(`/api/bookings/${id}/tickets?all=1`)).status(),
  ).toBe(403);
  await s.goto(bookingLink!);
  await expect(
    s.getByRole("heading", { name: "Pagina non disponibile" }),
  ).toBeVisible();
  const row = a.getByRole("row").filter({ hasText: "Società seconda" });
  await row.getByText("Reimposta password", { exact: true }).click();
  await row
    .getByLabel("Nuova password", { exact: true })
    .fill("NuovaPassword2026");
  await row.getByRole("button", { name: "Salva nuova password" }).click();
  await expect(row.getByText("Operazione completata.")).toBeVisible();
  await s.goto("/");
  await expect(s).toHaveURL(/login/);
  await s.getByLabel("Email", { exact: true }).fill("seconda@example.test");
  await s.getByLabel("Password", { exact: true }).fill("NuovaPassword2026");
  await s.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(s).not.toHaveURL(/login/);
  await a.screenshot({
    path: "artifacts/screenshots/societies-desktop.png",
    fullPage: true,
  });
  const signup = await s.request.post("/api/auth/sign-up/email", {
    data: {
      name: "Intruso",
      email: "intruso@example.test",
      password: "Test-PastiGare-2026!",
    },
    headers: { Origin: process.env.BETTER_AUTH_URL! },
  });
  expect(signup.ok()).toBeFalsy();
  await admin.close();
  await society.close();
});

test("menu guidato con quattro portate: aggiunta, errore duplicato e salvataggio", async ({
  browser,
}) => {
  // Separate trusted proxy IP for this independent login avoids the shared test-machine login throttle.
  const context = await browser.newContext({
      extraHTTPHeaders: { "x-real-ip": "127.0.0.2" },
    }),
    page = await context.newPage();
  page.on("dialog", (d) => d.accept());
  await login(page, "gestore@example.test");
  await page.goto("/admin/settings");
  await page.getByText("Aggiungi una giornata", { exact: true }).click();
  const editor = page.locator(".day-details").last();
  await editor.getByLabel("Data", { exact: true }).fill("2026-12-20");
  await editor
    .getByLabel("Prezzo del pasto (€)", { exact: true })
    .fill("14,50");
  for (const [course, value] of [
    ["Primo", "Lasagne al forno"],
    ["Secondo", "Arrosto di tacchino"],
    ["Contorno", "Verdure grigliate"],
    ["Dolce", "Torta di mele"],
  ])
    await editor
      .getByLabel(`${course} · piatto 1`, { exact: true })
      .fill(value);
  await editor
    .getByRole("button", {
      name: "+ Aggiungi alternativa · primo",
      exact: true,
    })
    .click();
  await editor
    .getByLabel("Primo · piatto 2", { exact: true })
    .fill("Lasagne al forno");
  await editor.getByRole("button", { name: "Salva giornata e menu" }).click();
  await expect(editor.getByRole("alert")).toContainText("due volte");
  await editor
    .getByLabel("Primo · piatto 2", { exact: true })
    .fill("Risotto ai funghi");
  await page.screenshot({
    path: "artifacts/screenshots/menu-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/screenshots/menu-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await editor.getByRole("button", { name: "Salva giornata e menu" }).click();
  await expect(page.getByText("20/12/2026", { exact: true })).toBeVisible();
  await context.close();
});

test("POS in sede: emissione, email da configurare e saldo successivo", async ({
  browser,
}) => {
  const society = await browser.newContext(),
    staff = await browser.newContext();
  const s = await society.newPage(),
    a = await staff.newPage();
  s.on("dialog", (d) => d.accept());
  a.on("dialog", (d) => d.accept());
  await login(s, "societa@example.test");
  await s
    .getByRole("button", { name: "Aggiungi un ordine", exact: true })
    .click();
  await expect(s).toHaveURL(/bookings/);
  const url = s.url();
  await s.getByRole("button", { name: "Aggiungi partecipante" }).click();
  await s
    .getByLabel("Primo atleta 1", { exact: true })
    .selectOption({ label: "Pasta al pomodoro" });
  await s
    .getByLabel("Secondo atleta 1", { exact: true })
    .selectOption({ label: "Pollo con patate" });
  await s.getByLabel("Note alimentari atleta 1").fill("Allergia alle noci");
  await s.getByLabel("Come vuoi pagare?").selectOption("POS");
  await s.getByRole("button", { name: "Salva bozza" }).click();
  await expect(
    s.getByRole("button", { name: "Invia prenotazione" }),
  ).toBeEnabled();
  await s.getByRole("button", { name: "Invia prenotazione" }).click();
  await expect(s.getByText(/Pagamento richiesto in sede/)).toBeVisible();
  await login(a, "gestore@example.test");
  await a.goto(url);
  await a.getByRole("button", { name: "Autorizza tagliandi" }).click();
  await expect(
    a.getByRole("heading", { name: "Tagliandi", exact: true }),
  ).toBeVisible();
  await expect(
    a.getByRole("button", { name: "Invia email e tagliandi" }),
  ).toBeDisabled();
  await expect(a.getByText(/Da saldare in sede:/)).toBeVisible();
  expect(
    (
      await s.request.get(
        url.replace("/bookings/", "/api/bookings/") + "/tickets",
      )
    ).status(),
  ).toBe(200);
  await s.reload();
  await expect(
    s.getByRole("link", { name: "Scarica tagliandi PDF" }),
  ).toBeVisible();
  await a
    .getByRole("button", { name: "Segna pagamento ricevuto", exact: true })
    .click();
  await expect(a.getByText("Pagata", { exact: true })).toBeVisible();
  await society.close();
  await staff.close();
});

test("iscrizione richiede un link evento valido e API generica disabilitata", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Iscriviti" })).toHaveCount(0);
  await expect(
    page.getByText(
      "Per iscrivere la tua società, richiedi il link dell’evento al gestore.",
    ),
  ).toBeVisible();
  await page.goto("/register");
  await expect(
    page.getByRole("alert").filter({ hasText: "Iscrizioni non disponibili" }),
  ).toContainText("Iscrizioni non disponibili");
  const response = await page.request.post("/api/auth/sign-up/email", {
    data: {
      name: "Nuova società",
      email: "nuova@example.test",
      password: "Test-PastiGare-2026!",
    },
  });
  expect(response.ok()).toBeFalsy();
});

test("link evento, iscrizione autonoma, accesso esistente e cancellazione società", async ({
  browser,
}) => {
  const staffContext = await browser.newContext();
  const societyContext = await browser.newContext();
  const manager = await staffContext.newPage();
  const society = await societyContext.newPage();
  manager.on("dialog", (dialog) => dialog.accept());
  await login(manager, "gestore@example.test");
  await manager.goto("/admin/settings");
  const link = await manager
    .getByLabel("Link di iscrizione all’evento", { exact: true })
    .inputValue();
  await expect(
    manager.getByRole("button", { name: "Cancella evento", exact: true }),
  ).toHaveCount(0);
  await manager.screenshot({
    path: "artifacts/screenshots/registration-settings-desktop.png",
    fullPage: true,
  });
  await manager.setViewportSize({ width: 390, height: 844 });
  await manager.screenshot({
    path: "artifacts/screenshots/registration-settings-mobile.png",
    fullPage: true,
  });
  expect(
    await manager.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await society.setExtraHTTPHeaders({
    "x-real-ip": "registration-" + Date.now(),
  });
  await society.goto(link);
  const name = "Società autonoma " + Date.now();
  const email = `autonoma-${Date.now()}@example.test`;
  await society.getByLabel("Nome società", { exact: true }).fill(name);
  await society
    .getByLabel("Nome e cognome referente")
    .fill("Referente autonomo");
  await society.getByLabel("Telefono", { exact: true }).fill("3331234567");
  await society.getByLabel("Email di accesso").fill(email);
  await society
    .getByLabel("Password", { exact: true })
    .fill("Test-PastiGare-2026!");
  await society.getByLabel("Conferma password").fill("Test-PastiGare-2026!");
  expect(
    await society
      .getByLabel("Password", { exact: true })
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBeGreaterThan(180);
  await society.screenshot({
    path: "artifacts/screenshots/registration-desktop.png",
    fullPage: true,
  });
  await society.setViewportSize({ width: 390, height: 844 });
  expect(
    await society
      .getByLabel("Password", { exact: true })
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBeGreaterThan(180);
  await society.screenshot({
    path: "artifacts/screenshots/registration-mobile.png",
    fullPage: true,
  });
  expect(
    await society.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await society
    .getByRole("button", { name: "Crea accesso e iscrivi la società" })
    .click();
  await expect(society).toHaveURL(/login\?registered=1/);
  await manager.reload();
  await expect(manager.getByLabel(name, { exact: true })).toBeChecked();
  await manager.getByLabel(name, { exact: true }).uncheck();
  await manager
    .getByRole("button", { name: "Salva società associate" })
    .click();
  await expect(manager.getByRole("status")).toContainText(
    "Operazione completata",
  );
  await society.goto(link + "&existing=1");
  await society.getByLabel("Email di accesso").fill(email);
  await society
    .getByLabel("Password", { exact: true })
    .fill("Test-PastiGare-2026!");
  await society
    .getByRole("button", { name: "Accedi e iscrivi la società" })
    .click();
  await expect(society).toHaveURL(/\/$/);
  await expect(
    society.getByRole("button", { name: "Crea prenotazione" }),
  ).toBeVisible();
  await manager.reload();
  await expect(manager.getByLabel(name, { exact: true })).toBeChecked();
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  admin.on("dialog", (dialog) => dialog.accept());
  await login(admin, "admin@example.test");
  await admin.goto("/admin/settings?section=societies");
  const row = admin.getByRole("row").filter({ hasText: email });
  await row
    .getByRole("button", { name: "Cancella società", exact: true })
    .click();
  await expect(row).toHaveCount(0);
  await society.reload();
  await expect(society).toHaveURL(/login/);
  await admin.goto("/admin/settings");
  await expect(
    admin.getByRole("button", { name: "Cancella evento", exact: true }),
  ).toBeDisabled();
  await admin.goto("/admin/settings?event=new");
  const eventName = "Evento da cancellare " + Date.now();
  await admin.getByLabel("Nome evento").fill(eventName);
  await admin
    .getByLabel("Gestore assegnato")
    .selectOption({ label: "Gestore demo · gestore@example.test" });
  await admin
    .getByLabel("Scadenza prenotazioni (ora italiana)")
    .fill(
      new Date(Date.now() + 86400000 * 10).toISOString().slice(0, 10) +
        "T23:00",
    );
  await admin.getByRole("button", { name: "Crea evento pubblicato" }).click();
  await expect(admin).toHaveURL(/event=(?!new)[^&]+/);
  await expect(
    admin.getByRole("button", { name: "Cancella evento", exact: true }),
  ).toBeEnabled();
  await admin
    .getByRole("button", { name: "Cancella evento", exact: true })
    .click();
  await expect(admin).toHaveURL(/\/admin\/events$/);
  await expect(admin.getByText(eventName, { exact: true })).toHaveCount(0);
  await adminContext.close();
  await societyContext.close();
  await staffContext.close();
});
