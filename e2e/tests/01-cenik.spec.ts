import { expect, test } from "@playwright/test";
import { resetDb } from "../support/db";
import { tickerCard } from "../support/helpers";

test.describe("Gost: javni borzni cenik", () => {
  test.beforeEach(resetDb);

  test("gost filtrira cenik po kategoriji, filter ostane po osvežitvi, nato odpre podrobnosti pijače", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Borzni cenik" }),
    ).toBeVisible();
    const tickers = page.locator(".ticker");
    await expect(tickers).toHaveCount(8);

    const categories = page.getByRole("group", { name: "Kategorije" });
    await categories.getByRole("button", { name: "Koktajli" }).click();

    await expect(page).toHaveURL(/\?kategorija=Koktajli$/);
    await expect(tickers).toHaveCount(3);
    await expect(tickerCard(page, "Pivo Laško 0,5 l")).toHaveCount(0);
    for (const badge of await tickers.locator(".badge").all()) {
      await expect(badge).toHaveText("Koktajli");
    }

    await page.reload();
    await expect(
      categories.getByRole("button", { name: "Koktajli" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(tickers).toHaveCount(3);

    await tickerCard(page, "Mojito").click();
    await expect(page).toHaveURL(/\/pijace\/[0-9a-f-]{36}$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Mojito" }),
    ).toBeVisible();
    await expect(page.getByText("Osnovna cena 7,50 €")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Gibanje cene v zadnji uri" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "← Nazaj na cenik" }).click();
    await expect(
      page.getByRole("heading", { name: "Borzni cenik" }),
    ).toBeVisible();
    await expect(tickers).toHaveCount(8);
  });
});
