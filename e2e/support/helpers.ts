import { expect, type Locator, type Page } from "@playwright/test";

export async function login(
  page: Page,
  user: { email: string; password: string },
) {
  if (!page.url().includes("/prijava")) await page.goto("/prijava");
  await page.getByLabel("E-pošta", { exact: true }).fill(user.email);
  await page.getByLabel("Geslo", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Prijava" }).click();
  await expect(page.getByRole("button", { name: "Odjava" })).toBeVisible();
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: "Odjava" }).click();
  await expect(page.getByRole("link", { name: "Prijava" })).toBeVisible();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Borzni cenik" }),
  ).toBeVisible();
}

export function parseEur(text: string): number {
  const digits = text.replace(/[^\d,-]/g, "").replace(",", ".");
  const value = Number(digits);
  if (!digits || Number.isNaN(value)) throw new Error(`Ni znesek: "${text}"`);
  return value;
}

export async function readEur(locator: Locator): Promise<number> {
  return parseEur((await locator.textContent()) ?? "");
}

export const sumCents = (values: number[]) =>
  values.reduce((sum, v) => sum + Math.round(v * 100), 0);

export const tickerCard = (page: Page, drinkName: string) =>
  page
    .locator(".ticker")
    .filter({ has: page.getByText(drinkName, { exact: true }) });
