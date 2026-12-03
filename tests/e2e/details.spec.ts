import { test, expect, readData } from './fixtures';

test('el resaltado del menú lateral se ubica sobre la sección elegida', async ({ page }) => {
  const pillTop = () => page.locator('.rail-pill').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
  const itemTop = (name: string) => page.getByRole('button', { name }).evaluate((el) => el.closest('li')!.offsetTop);
  expect(await pillTop()).toBe(await itemTop('Inicio'));
  const target = await itemTop('Mi cuidado');
  expect(target).toBeGreaterThan(100);
  await page.getByRole('button', { name: 'Mi cuidado' }).click();
  await expect.poll(pillTop).toBe(target);
});

test('el sonido al tocar viene apagado y se puede activar en Ajustes', async ({ page }) => {
  expect((await readData(page)).prefs.touchSound).toBe(false);
  await page.getByRole('button', { name: /Ajustes|Configuración/ }).first().click();
  const settings = page.getByRole('dialog', { name: 'Configuración' });
  await settings.getByRole('radio', { name: 'Sonido' }).or(settings.getByRole('button', { name: 'Sonido', exact: true })).first().click();
  await settings.getByRole('switch', { name: /Sonido al tocar/ }).click();
  await expect.poll(async () => (await readData(page)).prefs.touchSound).toBe(true);
});
