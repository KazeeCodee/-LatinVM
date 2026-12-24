import { expect, type Page } from "@playwright/test";

export async function verifyWorkspace(page: Page) {
  const main = page.getByRole("main");
  const sidebar = page.locator("aside");
  const toolbar = page.getByRole("banner");
  const sidebarItem = (name: string) => sidebar.getByRole("link", { name, exact: true });
  await page.setViewportSize({ width: 1366, height: 700 });
  await sidebarItem("Configuración").click();
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Parámetros operativos", { timeout: 30_000 });
  await main.evaluate((node) => { node.scrollTop = 480; });
  await expect.poll(() => main.evaluate((node) => node.scrollTop)).toBe(480);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect((await toolbar.boundingBox())?.y).toBe(0);
  expect((await sidebar.boundingBox())?.y).toBe(0);

  await expect(sidebarItem("Equipo")).toHaveCount(0);
  await sidebarItem("Reservas").click();
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Reservas", { timeout: 30_000 });
  expect(await main.evaluate((node) => node.scrollTop)).toBe(0);
  await page.goBack();
  await expect.poll(() => main.evaluate((node) => node.scrollTop), { timeout: 15_000 }).toBe(480);

  const initialWidth = (await main.boundingBox())!.width;
  await sidebar.getByRole("button", { name: "Contraer menú" }).click();
  expect((await main.boundingBox())!.width).toBeGreaterThan(initialWidth);
  await sidebar.getByRole("button", { name: "Expandir menú" }).click();

  await page.setViewportSize({ width: 320, height: 640 });
  const toggle = page.getByRole("button", { name: "Abrir menú" });
  await toggle.click();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page.getByRole("dialog").getByRole("link", { name: "Agenda" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(main.getByRole("region", { name: "Calendario de reservas" })).toBeVisible({ timeout: 30_000 });
  expect(await main.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
  await expect(main.getByRole("button", { name: "Mes", exact: true })).toHaveAttribute("aria-pressed", "true");
  const month = await main.getByRole("heading", { level: 2 }).innerText();
  await main.getByRole("button", { name: "Mes siguiente" }).click();
  await expect(main.getByRole("heading", { level: 2 })).not.toHaveText(month);
  await expect(page).toHaveURL(/view=month/, { timeout: 30_000 });
}
