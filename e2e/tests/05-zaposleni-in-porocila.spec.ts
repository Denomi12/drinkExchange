import { expect, test } from "@playwright/test";
import { resetDb } from "../support/db";
import { login, logout, readEur } from "../support/helpers";
import { MANAGER } from "../support/users";

const NEW_WAITER = {
  name: "Vid Novinec",
  email: "vid.novinec@e2e.si",
  password: "novo-geslo-123",
};

test.describe("Upravitelj: nov zaposleni in pregled prodaje", () => {
  test.beforeEach(resetDb);

  test("upravitelj ustvari natakarja, ta proda pijačo, upravitelj prodajo najde med naročili in v poročilu", async ({
    page,
  }) => {
    await login(page, MANAGER);
    await page.getByRole("link", { name: "Upravljanje" }).click();
    await page.getByRole("link", { name: "Uporabniki" }).click();
    await expect(
      page.getByRole("heading", { name: "Nov račun" }),
    ).toBeVisible();

    await page.getByLabel("Ime").fill(NEW_WAITER.name);
    await page.getByLabel("E-pošta").fill(NEW_WAITER.email);
    await page.getByLabel("Začetno geslo").fill(NEW_WAITER.password);
    await page.getByLabel("Vloga").selectOption("WAITER");
    await page.getByRole("button", { name: "Ustvari" }).click();

    const userRow = page
      .locator("tbody tr")
      .filter({ hasText: NEW_WAITER.email });
    await expect(userRow).toContainText(NEW_WAITER.name);
    await expect(userRow).toContainText("natakar");
    await expect(userRow.locator(".badge")).toHaveText("aktiven");

    await logout(page);
    await login(page, NEW_WAITER);
    await expect(page.getByText(`${NEW_WAITER.name} (natakar)`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Upravljanje" })).toHaveCount(
      0,
    );
    await page.getByRole("button", { name: "+ Novo naročilo" }).click();
    await page.getByLabel("Količina Mojito").fill("3");
    await page
      .locator(".drink-picker li")
      .filter({ hasText: "Mojito" })
      .getByRole("button", { name: "Dodaj" })
      .click();
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    const total = await readEur(page.locator(".order-total strong"));
    await page.getByRole("button", { name: "Zaključi" }).click();
    await page.getByRole("button", { name: "Da", exact: true }).click();
    await expect(page.locator(".badge.status-COMPLETED")).toHaveText(
      "zaključeno",
    );

    await logout(page);
    await login(page, MANAGER);
    await page.getByRole("link", { name: "Upravljanje" }).click();
    await page.getByRole("link", { name: "Vsa naročila" }).click();
    await expect(page).toHaveURL(/\/upravljanje\/narocila$/);
    await page.getByLabel("Natakar").selectOption({ label: NEW_WAITER.name });
    const orderRow = page.locator("tbody tr");
    await expect(orderRow).toHaveCount(1);
    await expect(orderRow.locator("td").nth(1)).toHaveText(NEW_WAITER.name);
    await expect(orderRow.locator("td").nth(2)).toHaveText("3× Mojito");
    await expect(orderRow.locator(".badge")).toHaveText("zaključeno");
    expect(await readEur(orderRow.locator("td.num"))).toBe(total);

    await page.getByRole("link", { name: "Najbolj prodajane" }).click();
    await expect(
      page.getByText(/^Prodanih kosov: 3 · prihodek:/),
    ).toBeVisible();
    const reportRow = page.locator("tbody tr");
    await expect(reportRow).toHaveCount(1);
    await expect(reportRow.locator("td").nth(1)).toHaveText("Mojito");
    await expect(reportRow.locator("td").nth(3)).toHaveText("3");
    expect(await readEur(reportRow.locator("td").nth(4))).toBe(total);
  });
});
