import { test, expect, Page } from "@playwright/test";

const password = "Test-PastiGare-2026!";
async function login(page: Page, email: string) {
  await page.setExtraHTTPHeaders({
    "x-real-ip": "tenancy-" + Date.now() + Math.random(),
  });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test("admin crea e assegna eventi; gestori vedono solo il proprio lavoro", async ({
  browser,
}) => {
  const adminContext = await browser.newContext();
  const managerContext = await browser.newContext();
  const admin = await adminContext.newPage();
  const manager = await managerContext.newPage();
  await login(admin, "admin@example.test");
  const suffix = Date.now();
  const emails = [
    `manager-a-${suffix}@example.test`,
    `manager-b-${suffix}@example.test`,
  ];
  const names = [`Gestore A ${suffix}`, `Gestore B ${suffix}`];
  const eventNames = [`Evento A ${suffix}`, `Evento B ${suffix}`];
  for (let i = 0; i < 2; i++) {
    await admin.goto("/admin/managers");
    const panel = admin
      .locator("details")
      .filter({ has: admin.getByText("Aggiungi gestore", { exact: true }) });
    if (!(await panel.evaluate((el) => (el as HTMLDetailsElement).open)))
      await panel.getByText("Aggiungi gestore", { exact: true }).click();
    await panel.getByLabel("Nome gestore").fill(names[i]);
    await panel.getByLabel("Email di accesso").fill(emails[i]);
    await panel.getByLabel("Password", { exact: true }).fill(password);
    await panel
      .getByRole("button", { name: "Crea gestore", exact: true })
      .click();
    await expect(
      admin.getByRole("cell").filter({ hasText: emails[i] }),
    ).toBeVisible();
  }
  await admin.screenshot({
    path: "artifacts/screenshots/managers-desktop.png",
    fullPage: true,
  });
  await admin.setViewportSize({ width: 390, height: 844 });
  await admin.screenshot({
    path: "artifacts/screenshots/managers-mobile.png",
    fullPage: true,
  });
  expect(
    await admin.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await admin.setViewportSize({ width: 1280, height: 900 });
  const eventUrls: string[] = [];
  for (let i = 0; i < 2; i++) {
    await admin.goto("/admin/settings?event=new");
    await admin
      .getByLabel("Gestore assegnato")
      .selectOption({ label: `${names[i]} · ${emails[i]}` });
    await admin.getByLabel("Nome evento").fill(eventNames[i]);
    await admin
      .getByLabel("Scadenza prenotazioni (ora italiana)")
      .fill(
        new Date(Date.now() + 86400000 * 10).toISOString().slice(0, 10) +
          "T23:00",
      );
    // No society or bank details are required before the manager takes over.
    await admin.getByRole("button", { name: "Crea evento pubblicato" }).click();
    await expect(admin).toHaveURL(/event=(?!new)[^&]+/);
    await expect(
      admin.getByRole("heading", { name: eventNames[i], exact: true }),
    ).toBeVisible();
    eventUrls.push(admin.url());
    await expect(
      admin.getByRole("combobox", { name: "Evento", exact: true }),
    ).toHaveValue(new URL(admin.url()).searchParams.get("event")!);
  }
  await admin.screenshot({
    path: "artifacts/screenshots/admin-assignment-desktop.png",
    fullPage: true,
  });
  await admin.setViewportSize({ width: 390, height: 844 });
  await admin.goto(eventUrls[0] + "&edit=1");
  await admin.screenshot({
    path: "artifacts/screenshots/admin-assignment-mobile.png",
    fullPage: true,
  });
  expect(
    await admin.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await login(manager, emails[0]);
  await expect(
    manager.getByRole("link", { name: "Gestori", exact: true }),
  ).toHaveCount(0);
  await manager.goto("/admin/settings");
  await expect(
    manager.getByRole("heading", { name: eventNames[0], exact: true }),
  ).toBeVisible();
  await expect(
    manager.getByRole("link", { name: "Nuovo evento", exact: true }),
  ).toHaveCount(0);
  await expect(manager.getByLabel("Gestore assegnato")).toHaveCount(0);
  await expect(
    manager.getByRole("option", { name: eventNames[1], exact: true }),
  ).toHaveCount(0);
  await manager.goto(eventUrls[1]);
  await expect(
    manager.getByRole("heading", { name: eventNames[1], exact: true }),
  ).toHaveCount(0);
  await manager.goto("/admin/managers");
  await expect(manager).toHaveURL(/\/admin$/);
  await expect(
    manager.getByRole("option", { name: eventNames[1], exact: true }),
  ).toHaveCount(0);
  await manager.goto("/admin/pickup");
  await expect(
    manager.getByText("Atletica Aurora (demo)", { exact: true }),
  ).toHaveCount(0);
  await manager.goto("/admin/settings?section=societies");
  await manager
    .getByLabel("Società", { exact: true })
    .fill(`Società A ${suffix}`);
  await manager.getByLabel("Referente", { exact: true }).fill("Referente A");
  await manager
    .getByLabel("Email di accesso", { exact: true })
    .fill(`society-a-${suffix}@example.test`);
  await manager.getByLabel("Password", { exact: true }).fill(password);
  await manager
    .getByRole("button", { name: "Crea società", exact: true })
    .click();
  await expect(
    manager.getByRole("cell").filter({ hasText: `Società A ${suffix}` }),
  ).toBeVisible();
  await manager.goto(eventUrls[0] + "&edit=1");
  await expect(manager.getByLabel("Nome evento")).toHaveCount(0);
  await expect(
    manager.getByLabel("Scadenza prenotazioni (ora italiana)"),
  ).toHaveCount(0);
  await expect(manager.getByLabel("Intestatario conto")).toBeVisible();
  await expect(
    manager.getByRole("link", { name: "Modifica evento", exact: true }),
  ).toHaveCount(0);
  await manager.getByLabel(`Società A ${suffix}`, { exact: true }).check();
  await manager
    .getByRole("button", { name: "Salva società associate", exact: true })
    .click();
  await expect(manager).toHaveURL(/event=/);
  await expect(manager.getByText(/1 società associata/)).toBeVisible();
  await manager.getByLabel("Intestatario conto").fill("Associazione prova");
  await manager
    .getByLabel("IBAN", { exact: true })
    .fill("IT00X0000000000000000000000");
  await manager
    .getByLabel("Istruzioni pagamento")
    .fill("Indicare il codice ordine");
  await manager
    .getByRole("button", { name: "Salva dati bonifico", exact: true })
    .click();
  await expect(
    manager
      .locator("form")
      .filter({
        has: manager.getByRole("button", {
          name: "Salva dati bonifico",
          exact: true,
        }),
      })
      .getByRole("status"),
  ).toContainText("Operazione completata");
  await manager.reload();
  await expect(manager.getByLabel("Intestatario conto")).toHaveValue(
    "Associazione prova",
  );
  await manager.screenshot({
    path: "artifacts/screenshots/manager-settings-desktop.png",
    fullPage: true,
  });
  await manager.setViewportSize({ width: 390, height: 844 });
  await manager.screenshot({
    path: "artifacts/screenshots/manager-settings-mobile.png",
    fullPage: true,
  });
  expect(
    await manager.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await adminContext.close();
  await managerContext.close();
});
