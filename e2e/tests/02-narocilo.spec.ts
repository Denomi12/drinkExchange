import { expect, test } from "@playwright/test";
import { resetDb } from "../support/db";
import { login, readEur, sumCents } from "../support/helpers";
import { WAITER } from "../support/users";

test.describe("Natakar: naročilo z zaklenjenimi cenami", () => {
  test.beforeEach(resetDb);

  test("natakar se prijavi, sestavi naročilo in ga po osvežitvi najde z enakimi zaklenjenimi cenami", async ({
    page,
  }) => {
    await page.goto("/narocila");
    await expect(page).toHaveURL(/\/prijava$/);
    await login(page, WAITER);
    await expect(page).toHaveURL(/\/narocila$/);
    await expect(
      page.getByRole("heading", { name: "Moja naročila" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "+ Novo naročilo" }).click();
    await expect(page).toHaveURL(/\/narocila\/[0-9a-f-]{36}$/);
    const orderUrl = page.url();
    await expect(page.getByText("Naročilo še nima postavk.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Zaključi" })).toBeDisabled();

    const picker = page.locator(".drink-picker li");
    await page.getByLabel("Količina Pivo Laško 0,5 l").fill("2");
    await picker
      .filter({ hasText: "Pivo Laško 0,5 l" })
      .getByRole("button", { name: "Dodaj" })
      .click();
    await picker
      .filter({ hasText: "Gin tonic" })
      .getByRole("button", { name: "Dodaj" })
      .click();

    const rows = page.locator("table tbody tr");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0).locator("td").nth(0)).toHaveText(
      "Pivo Laško 0,5 l",
    );
    await expect(rows.nth(0).locator("td").nth(1)).toHaveText("2");
    await expect(rows.nth(1).locator("td").nth(0)).toHaveText("Gin tonic");

    const locked: { unit: number; total: number }[] = [];
    for (const row of await rows.all()) {
      const cells = row.locator("td");
      const quantity = Number(await cells.nth(1).textContent());
      const unit = await readEur(cells.nth(2));
      const total = await readEur(cells.nth(3));
      expect(Math.round(total * 100)).toBe(quantity * Math.round(unit * 100));
      locked.push({ unit, total });
    }
    const orderTotal = await readEur(page.locator(".order-total strong"));
    expect(Math.round(orderTotal * 100)).toBe(
      sumCents(locked.map((l) => l.total)),
    );

    await page.reload();
    await expect(rows).toHaveCount(2);
    for (const [i, row] of (await rows.all()).entries()) {
      expect(await readEur(row.locator("td").nth(2))).toBe(locked[i].unit);
    }
    expect(await readEur(page.locator(".order-total strong"))).toBe(orderTotal);

    await page.getByRole("link", { name: "← Vsa naročila" }).click();
    await expect(page.getByRole("tab", { name: "Odprta" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const listRow = page.locator("table tbody tr");
    await expect(listRow).toHaveCount(1);
    await expect(listRow.locator("td").nth(1)).toHaveText(
      "2× Pivo Laško 0,5 l, 1× Gin tonic",
    );
    await expect(listRow.locator(".badge")).toHaveText("odprto");
    expect(await readEur(listRow.locator("td.num"))).toBe(orderTotal);

    await listRow.getByRole("link").click();
    await expect(page).toHaveURL(orderUrl);
  });
});
