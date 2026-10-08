import { test, expect, Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
async function login(page: Page, email: string) {
  await page.setExtraHTTPHeaders({
    "x-real-ip": "restyle-" + Date.now() + Math.random(),
  });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Test-PastiGare-2026!");
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
}
async function capture(page: Page, name: string) {
  for (const [size, viewport] of [
    ["desktop", { width: 1536, height: 1024 }],
    ["mobile", { width: 390, height: 844 }],
  ] as const) {
    await page.setViewportSize(viewport);
    await page.screenshot({
      path: `artifacts/screenshots/restyle-${name}-${size}.png`,
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " " + size + " overflow",
    ).toBe(true);
  }
  await page.setViewportSize({ width: 1536, height: 1024 });
}
test("Petrolio: identità, panoramica, filtri, contesto dei tre ruoli e menu mobile", async ({
  browser,
}) => {
  mkdirSync("artifacts/screenshots", { recursive: true });
  const context = await browser.newContext(),
    page = await context.newPage();
  await page.goto("/login");
  await page
    .getByLabel("Email", { exact: true })
    .fill("incorrect@example.test");
  await page.getByLabel("Password", { exact: true }).fill("PasswordErrata!");
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(page.locator("form .error")).toContainText(
    "Accesso non riuscito",
  );
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(
    "incorrect@example.test",
  );
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue(
    "PasswordErrata!",
  );
  await page.goto("/login");
  await capture(page, "login");
  await login(page, "admin@example.test");
  await expect(
    page.getByRole("heading", { name: "Tutti gli eventi", exact: true }),
  ).toBeVisible();
  await capture(page, "admin");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Apri menu", exact: true }).click();
  await expect(
    page.getByRole("navigation", { name: "Menu principale" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Panoramica", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Chiudi menu", exact: true }).click();
  await page.setViewportSize({ width: 1536, height: 1024 });
  await page
    .getByLabel("Cerca evento o gestore")
    .fill("Nessun evento corrispondente-xyz");
  await page.getByRole("button", { name: "Filtra", exact: true }).click();
  await expect(page).toHaveURL(/q=Nessun/);
  await expect(
    page.getByRole("heading", { name: "Nessun evento corrisponde ai filtri" }),
  ).toBeVisible();
  await capture(page, "empty-filters");
  await page
    .getByRole("link", { name: "Ripristina filtri", exact: true })
    .click();
  await page.getByLabel("Cerca evento o gestore").fill("Trofeo");
  await page.getByRole("button", { name: "Filtra", exact: true }).click();
  await page
    .locator(".event-table")
    .getByRole("link", { name: "Gestisci", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/settings\?event=/);
  const event = new URL(page.url()).searchParams.get("event")!;
  await expect(page.locator(".event-context")).toContainText("Trofeo");
  await page
    .getByRole("navigation", { name: "Strumenti dell’evento" })
    .getByRole("link", { name: "Ordini e pagamenti", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp("event=" + event));
  await page
    .getByRole("link", { name: "Tutti gli eventi", exact: false })
    .click();
  await expect(page).toHaveURL(/q=Trofeo/);
  await page.goto("/admin/settings?event=new");
  await page
    .getByLabel("Gestore assegnato")
    .selectOption({ label: "Gestore demo · gestore@example.test" });
  await page.getByLabel("Nome evento").fill("Evento QA menu da completare");
  await page
    .getByLabel("Scadenza prenotazioni (ora italiana)")
    .fill("2027-10-20T18:00");
  await page.getByRole("button", { name: "Crea evento pubblicato" }).click();
  await expect(page.getByRole("status")).toContainText("Evento salvato");
  await page.goto("/admin/events?q=Evento+QA");
  await expect(page.locator(".event-table")).toContainText(
    "Menu in preparazione",
  );
  await expect(page.locator(".event-table")).toContainText("Pubblicato");
  await capture(page, "menu-missing");
  await context.close();
  const managerContext = await browser.newContext(),
    manager = await managerContext.newPage();
  await login(manager, "gestore@example.test");
  await expect(
    manager.getByRole("heading", { name: "Ordini e pagamenti", exact: true }),
  ).toBeVisible();
  await expect(
    manager.getByRole("link", { name: "Gestori", exact: true }),
  ).toHaveCount(0);
  await capture(manager, "manager");
  const selected = await manager.locator(".context-picker select").inputValue();
  await manager
    .getByRole("navigation", { name: "Menu principale" })
    .getByRole("link", { name: "Cucina", exact: true })
    .click();
  await expect(manager).toHaveURL(new RegExp("event=" + selected));
  await managerContext.close();
  const societyContext = await browser.newContext(),
    society = await societyContext.newPage();
  await login(society, "societa@example.test");
  if (society.url().includes("profile")) {
    await society.getByLabel("Telefono referente").fill("0123456789");
    await society
      .getByRole("button", { name: "Salva dati e continua" })
      .click();
  }
  await capture(society, "society");
  const draft = society.getByRole("link", {
    name: "Continua la bozza",
    exact: true,
  });
  if (await draft.count()) await draft.first().click();
  else {
    const create = society.getByRole("button", {
      name: /Crea prenotazione|Aggiungi un ordine/,
    });
    if (await create.count()) await create.first().click();
    else
      await society
        .getByRole("link", { name: /Apri ordine|Apri tagliandi/ })
        .first()
        .click();
  }
  if (
    await society
      .getByRole("button", { name: "Aggiungi partecipante", exact: true })
      .count()
  ) {
    await society
      .getByRole("button", { name: "Aggiungi partecipante", exact: true })
      .click();
    await society
      .getByLabel("Nome atleta 1", { exact: true })
      .fill("Partecipante collaudo");
    await society
      .getByLabel("Primo atleta 1", { exact: true })
      .selectOption({ label: "Pasta al pomodoro" });
    await society
      .getByLabel("Secondo atleta 1", { exact: true })
      .selectOption({ label: "Pollo con patate" });
  }
  await capture(society, "booking");
  await societyContext.close();
});

test("ricerca gestori e ritorno all’elenco dopo salvataggio assistenza", async ({
  browser,
}) => {
  const context = await browser.newContext(),
    page = await context.newPage();
  await login(page, "admin@example.test");
  await page.goto("/admin/managers?q=gestore+demo");
  await expect(page.locator("tbody")).toContainText("gestore@example.test");
  await page.getByLabel("Cerca gestore").fill("assente-xyz");
  await page.getByRole("button", { name: "Cerca", exact: true }).click();
  await expect(
    page.getByText("Nessun gestore corrisponde alla ricerca.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.goto("/admin?q=Trofeo");
  await page
    .locator(".event-table")
    .getByRole("link", { name: "Gestisci", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/settings\?event=/);
  await page
    .getByRole("link", { name: "Modifica evento", exact: true })
    .click();
  await expect(page).toHaveURL(/return=/);
  await page.getByRole("button", { name: "Salva evento", exact: true }).click();
  await expect(page).toHaveURL(/saved=1/);
  await expect(page).toHaveURL(/return=/);
  await page
    .getByRole("link", { name: "Tutti gli eventi", exact: false })
    .click();
  await expect(page).toHaveURL(/q=Trofeo/);
  await context.close();
});
