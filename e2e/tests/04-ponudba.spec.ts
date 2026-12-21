import { expect, test, type Page } from "@playwright/test";
import { resetDb } from "../support/db";
import { login, logout, tickerCard } from "../support/helpers";
import { MANAGER } from "../support/users";

const DRINK = "Hugo spritz E2E";

async function openDrinksAdmin(page: Page) {
  await page.getByRole("link", { name: "Upravljanje" }).click();
  await expect(page).toHaveURL(/\/upravljanje\/pijace$/);
}

test.describe("Upravitelj: upravljanje ponudbe", () => {
  test.beforeEach(resetDb);

  test("upravitelj doda pijačo, ki se pokaže na javnem ceniku, in jo po deaktivaciji s cenika umakne", async ({
    page,
  }) => {
    await login(page, MANAGER);
    await openDrinksAdmin(page);

    const form = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Dodaj" }) });
    await form.getByLabel("Ime").fill(DRINK);
    await form.getByLabel("Kategorija").fill("Koktajli");
    await form.getByLabel("Osnovna cena (€)").fill("6,80");
    await form.getByLabel("Najnižja cena (€)").fill("7");
    await form.getByLabel("Najvišja cena (€)").fill("9");
    await form.getByRole("button", { name: "Dodaj" }).click();

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(
      page.locator("tbody tr").filter({ hasText: DRINK }),
    ).toHaveCount(0);
    await form.getByLabel("Najnižja cena (€)").fill("5");
    await form.getByRole("button", { name: "Dodaj" }).click();

    const row = page.locator("tbody tr").filter({ hasText: DRINK });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("6,80 €");
    await expect(row.locator(".badge")).toHaveText("aktivna");
    await expect(form.getByLabel("Ime")).toHaveValue("");

    await logout(page);
    const card = tickerCard(page, DRINK);
    await expect(card).toBeVisible();
    await expect(card.locator(".ticker-price")).toHaveText(/6,80\s€/);
    await expect(card.locator(".badge")).toHaveText("Koktajli");

    await login(page, MANAGER);
    await openDrinksAdmin(page);
    await row.getByRole("button", { name: "Deaktiviraj" }).click();
    await expect(row.locator(".badge")).toHaveText("neaktivna");

    await logout(page);
    await page.reload();
    await expect(page.locator(".ticker")).toHaveCount(8);
    await expect(tickerCard(page, DRINK)).toHaveCount(0);
  });
});
