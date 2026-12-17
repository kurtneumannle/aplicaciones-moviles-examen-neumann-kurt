import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';

const captura = (nombre: string) => ({ path: `e2e-capturas/${nombre}.png` });

async function registrar(page: Page) {
  await page.goto('/');
  await page.locator('ion-segment-button[value="register"]').click();
  await page.getByLabel('Usuario').fill(`ex${Date.now() % 1000000}`);
  await page.getByLabel('Clave').fill('clave-segura-1');
  await page.getByRole('button', { name: /crear cuenta/i }).click();
  await expect(page.getByRole('button', { name: /agregar tarea/i })).toBeVisible();
}

/** Audita con las reglas WCAG 2.1 A y AA; espera a que terminen las animaciones de Ionic. */
async function sinViolaciones(page: Page) {
  await page.waitForTimeout(3000); // que desaparezcan los avisos emergentes
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice']).analyze();
  expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => `${n.target.join(' ')} ${n.html} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
}

const ajustes = (page: Page) => page.getByRole('link', { name: /^ajustes/i }).click();

test('accesibilidad: auditoría axe de ingreso, tareas y ajustes (normal y alto contraste)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('ion-segment')).toBeVisible();
  await sinViolaciones(page);
  await registrar(page);
  await page.getByLabel('Título').fill('Tarea de ejemplo');
  await page.getByRole('button', { name: /agregar tarea/i }).click();
  await sinViolaciones(page);
  await ajustes(page);
  await expect(page.getByRole('heading', { name: 'Calendario externo' })).toBeVisible();
  await sinViolaciones(page);
  await page.getByText('Alto contraste').click();
  await sinViolaciones(page);
});

test('accesibilidad: se puede crear una tarea solo con el teclado', async ({ page }) => {
  await registrar(page);
  await page.getByLabel('Título').focus();
  await page.keyboard.type('Tarea con teclado');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Sin usar el puntero');
  await page.keyboard.press('Enter');
  await expect(page.locator('ion-item h3', { hasText: 'Tarea con teclado' })).toBeVisible();
});

test('notificaciones: modo demostración y simulación', async ({ page }) => {
  await registrar(page);
  await ajustes(page);
  await page.getByRole('button', { name: /activar notificaciones/i }).click();
  await page.getByRole('button', { name: /simular notificación/i }).click();
  await expect(page.getByText('Recordatorio de tarea (ejemplo)')).toBeVisible();
  await page.waitForTimeout(1500); // fin de la transición
  await page.screenshot(captura('03_notificaciones'));
});

test('calendario de ejemplo: exportar una tarea (POST) e importar eventos (GET)', async ({ page }) => {
  await registrar(page);
  await page.getByLabel('Título').fill('Entregar examen');
  await page.getByLabel('Descripción').fill('Subir el proyecto a EVA');
  await page.getByLabel(/fecha y hora/i).fill('2027-03-15T18:30');
  await page.waitForTimeout(1500); // fin de la transición
  await page.screenshot(captura('01_tarea_con_fecha'));
  await page.getByRole('button', { name: /agregar tarea/i }).click();
  await page.getByRole('button', { name: /añadir al calendario: entregar examen/i }).click();
  const item = page.locator('ion-item', { hasText: 'Entregar examen' });
  await expect(item.locator('ion-badge', { hasText: 'Calendario' })).toBeVisible();

  await ajustes(page);
  await page.getByRole('button', { name: /importar eventos/i }).click();
  await expect(page.locator('p.status')).toContainText('3 evento(s)');
  await page.waitForTimeout(1500); // fin de la transición
  await page.screenshot(captura('04_calendario_importar'));
  await page.getByRole('button', { name: /volver/i }).click();
  await expect(page.locator('ion-item h3', { hasText: 'Reunión de proyecto (ejemplo)' })).toBeVisible();
  await page.waitForTimeout(3000);
  await page.locator('h2', { hasText: 'Lista de tareas' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500); // fin de la transición
  await page.screenshot(captura('02_lista_con_calendario'));
});

test('preferencias: texto grande y alto contraste sin desplazamiento horizontal', async ({ page }) => {
  await registrar(page);
  await ajustes(page);
  await page.getByText('Texto grande').click();
  await page.getByText('Alto contraste').click();
  await expect(page.locator('html')).toHaveClass(/high-contrast/);
  await page.getByText('Alto contraste').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500); // fin de la transición
  await page.screenshot(captura('05_ajustes_contraste'));
  await page.getByRole('button', { name: /volver/i }).click();
  await expect(page.getByRole('button', { name: /agregar tarea/i })).toBeVisible();
  await page.waitForTimeout(1500); // fin de la transición
  await page.screenshot(captura('06_tareas_contraste'));
  const { ancho, visible } = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, visible: window.innerWidth }));
  expect(ancho).toBeLessThanOrEqual(visible);
});
