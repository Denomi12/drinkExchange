import { expect, test } from "@playwright/test";
import { resetDb } from "../support/db";
import { login, parseEur, readEur, tickerCard } from "../support/helpers";
import { WAITER } from "../support/users";

const DRINK = "Craft IPA 0,33 l";

test.describe("Natakar: zaključek naročila in dvig cene", () => {
  test.beforeEach(resetDb);

  test("zaključeno naročilo se premakne med zaključena, cena prodane pijače na javnem ceniku pa zraste", async ({
    page,
  }) => {
    await login(page, WAITER);
    await page.getByRole("button", { name: "+ Novo naročilo" }).click();

    await page.getByLabel(`Količina ${DRINK}`).fill("5");
    await page
      .locator(".drink-picker li")
      .filter({ hasText: DRINK })
      .getByRole("button", { name: "Dodaj" })
      .click();
    const item = page.locator("table tbody tr");
    await expect(item).toHaveCount(1);
    const lockedPrice = await readEur(item.locator("td").nth(2));

    await page.getByRole("button", { name: "Zaključi" }).click();
    await expect(page.getByText("Zaključi naročilo?")).toBeVisible();
    await page.getByRole("button", { name: "Da", exact: true }).click();

    await expect(page.locator(".badge.status-COMPLETED")).toHaveText(
      "zaključeno",
    );
    await expect(
      page.getByRole("heading", { name: "Dodaj pijačo" }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Zaključi" })).toHaveCount(0);

    await page.getByRole("link", { name: "← Vsa naročila" }).click();
    await expect(page.getByText("Ni naročil.")).toBeVisible();
    await page.getByRole("tab", { name: "Zaključena" }).click();
    const row = page.locator("table tbody tr");
    await expect(row).toHaveCount(1);
    await expect(row.locator("td").nth(1)).toHaveText(`5× ${DRINK}`);

    await page.getByRole("link", { name: "Cenik", exact: true }).click();
    const card = tickerCard(page, DRINK);
    await expect(card.locator(".ticker-price")).toBeVisible();
    expect(
      parseEur((await card.locator(".ticker-price").textContent()) ?? ""),
    ).toBeGreaterThan(lockedPrice);
    await expect(card.getByLabel("rast")).toBeVisible();

    await card.click();
    await expect(
      page.getByRole("heading", { level: 1, name: DRINK }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Za to pijačo v zadnji uri še ni zabeleženih sprememb cene.",
      ),
    ).toHaveCount(0);
    await expect(page.locator(".recharts-wrapper")).toBeVisible();
  });
});
