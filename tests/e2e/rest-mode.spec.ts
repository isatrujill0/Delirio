import { test as base, expect } from '@playwright/test';

const noAnim = '*,*::before,*::after{animation:none!important;transition:none!important}';

/** Rest mode: after 3 minutes without touches, the clock with family photos and words; a touch brings the screen back. */
base('tras 3 minutos sin tocar aparece el modo reposo y un toque vuelve a la misma pantalla', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.addStyleTag({ content: noAnim });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Leslie');
  await page.getByRole('button', { name: 'Mi cuidado' }).click();

  const rest = page.getByRole('dialog', { name: /Modo reposo/ });
  await page.clock.runFor(2 * 60_000);
  await expect(rest).toHaveCount(0);
  await page.clock.runFor(70_000);
  await expect(rest).toBeVisible();
  await expect(rest.locator('.rest-clock')).toBeVisible();
  await expect(rest.locator('.rest-msg blockquote')).not.toBeEmpty();
  // The call bell stays reachable over rest mode.
  await expect(page.getByRole('button', { name: 'Llamar a la enfermera' })).toBeVisible();

  await rest.click({ position: { x: 300, y: 200 } });
  await expect(rest).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mi cuidado');
});

base('el modo reposo no tapa una ventana abierta y se puede apagar en Ajustes', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.addStyleTag({ content: noAnim });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Leslie');
  await page.getByRole('button', { name: 'Llamar a la enfermera' }).click();
  await page.clock.runFor(5 * 60_000);
  await expect(page.getByRole('dialog', { name: /Modo reposo/ })).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /Ajustes|Configuración/ }).first().click();
  const settings = page.getByRole('dialog', { name: 'Configuración' });
  await settings.getByRole('switch', { name: /Modo reposo/ }).click();
  await expect(settings.getByRole('switch', { name: /Modo reposo/ })).toHaveAttribute('aria-checked', 'false');
  await settings.getByRole('button', { name: 'Cerrar' }).first().click();
  await expect(settings).toHaveCount(0);
  await page.clock.runFor(5 * 60_000);
  await expect(page.getByRole('dialog', { name: /Modo reposo/ })).toHaveCount(0);
});
