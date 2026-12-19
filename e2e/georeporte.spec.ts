import AxeBuilder from '@axe-core/playwright';
import { Page, expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';

/**
 * Pruebas de extremo a extremo de GeoReporte sobre dispositivos emulados. Los servicios externos se simulan
 * con respuestas fijas para que la prueba sea repetible; la última prueba usa los servicios reales y deja el
 * registro de red (evidencia tipo DevTools > Network).
 */
const POSTS = Array.from({ length: 12 }, (_, i) => ({
  userId: (i % 3) + 1,
  id: i + 1,
  title: `reporte de ejemplo ${i + 1}`,
  body: `Descripción del reporte de ejemplo número ${i + 1}`,
}));
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

async function simularServicios(page: Page): Promise<void> {
  await page.route('https://jsonplaceholder.typicode.com/**', route => {
    const m = route.request().method();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (m === 'GET') return route.fulfill({ headers: CORS, json: POSTS });
    if (m === 'POST') return route.fulfill({ status: 201, headers: CORS, json: { id: 101 } });
    return route.fulfill({ headers: CORS, json: {} });
  });
  await page.route('https://nominatim.openstreetmap.org/**', route =>
    route.fulfill({ headers: CORS, json: { address: { road: "Avenida Libertador Bernardo O'Higgins", house_number: '340', suburb: 'Santiago' } } })
  );
  await page.route('https://api.open-meteo.com/**', route => route.fulfill({ headers: CORS, json: { current: { temperature_2m: 23.4, weather_code: 1 } } }));
}

const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
async function captura(page: Page, nombre: string, proyecto: string): Promise<void> {
  await page.waitForTimeout(700); // deja terminar las transiciones antes de la foto
  await page.screenshot({ path: `e2e-capturas/${slug(proyecto)}__${nombre}.png` });
}

async function irA(page: Page, ruta: string): Promise<void> {
  await page.goto(ruta);
  await page.locator('ion-app.hydrated').waitFor();
}

async function llenarFormulario(page: Page, titulo: string): Promise<void> {
  await page.locator('ion-input[formcontrolname="titulo"] input').fill(titulo);
  await page.locator('ion-textarea[formcontrolname="descripcion"] textarea').fill('Hay un hundimiento de unos 40 centímetros en la calzada.');
}

test.beforeEach(async ({ page }) => {
  await simularServicios(page);
});

test('lista inicial con pestañas y menú lateral', async ({ page }, info) => {
  await irA(page, '/');
  const items = page.locator('ion-list[aria-label="Lista de reportes"] ion-item');
  await expect(items).toHaveCount(10); // primera página
  await expect(page.getByRole('heading', { name: /reporte de ejemplo/i }).first()).toBeVisible();
  for (const nombre of ['Reportes', 'Nuevo reporte', 'Resumen']) {
    await expect(page.locator('ion-tab-button', { hasText: new RegExp(nombre.split(' ')[0]) }).first()).toBeVisible();
  }
  await captura(page, '01_lista', info.project.name);
  await page.getByRole('button', { name: 'Abrir menú' }).first().click();
  await expect(page.getByText('Sincronizar ahora')).toBeVisible();
  await captura(page, '02_menu', info.project.name);
});

test('búsqueda con espera, filtro por categoría y estado vacío', async ({ page }, info) => {
  await irA(page, '/');
  await expect(page.locator('ion-list[aria-label="Lista de reportes"] ion-item').first()).toBeVisible();
  const buscador = page.locator('ion-searchbar input');
  await buscador.fill('ejemplo 3');
  await expect(page.locator('ion-list[aria-label="Lista de reportes"] ion-item')).toHaveCount(1);
  await buscador.fill('zzzz');
  await expect(page.getByRole('heading', { name: 'Sin resultados' })).toBeVisible();
  await captura(page, '03_sin_resultados', info.project.name);
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page.locator('ion-list[aria-label="Lista de reportes"] ion-item')).toHaveCount(10);
  await page.getByRole('button', { name: 'Luminaria' }).click();
  await expect(page.getByRole('button', { name: 'Luminaria' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('ion-list[aria-label="Lista de reportes"] ion-item').count()).toBeLessThan(10);
});

test('crear un reporte con foto, GPS, dirección y clima', async ({ page }, info) => {
  await irA(page, '/tabs/nuevo');
  await page.getByRole('button', { name: 'Guardar reporte' }).click();
  await expect(page.getByText('Escribe un título de 5 a 60 caracteres.')).toBeVisible();
  await captura(page, '04_validacion', info.project.name);

  await llenarFormulario(page, 'Bache profundo en la Alameda');
  await page.getByRole('button', { name: /tomar foto/i }).click();
  await page.locator('pwa-camera-modal-instance .shutter').first().click();
  await page.locator('pwa-camera-modal-instance .accept-use').click();
  await expect(page.getByAltText('Vista previa de la foto del reporte')).toBeVisible();

  await page.getByRole('button', { name: /usar mi ubicación/i }).click();
  await expect(page.getByText(/340, Santiago/)).toBeVisible();
  await expect(page.getByText(/23 °C/)).toBeVisible();
  await captura(page, '05_formulario_completo', info.project.name);

  await page.getByRole('button', { name: 'Guardar reporte' }).click();
  await expect(page).toHaveURL(/tabs\/reportes/);
  const primero = page.locator('ion-list[aria-label="Lista de reportes"] ion-item').first();
  await expect(primero).toContainText('Bache profundo en la Alameda');
  await expect(primero).not.toContainText('Por enviar'); // el servidor ya lo recibió
  await captura(page, '06_reporte_creado', info.project.name);
});

test('sin conexión el reporte queda en cola y se envía al volver internet', async ({ page, context }, info) => {
  await irA(page, '/');
  await expect(page.locator('ion-list[aria-label="Lista de reportes"] ion-item').first()).toBeVisible();
  // se visita la pestaña «Nuevo» antes de cortar la red: en el navegador sus archivos se descargan al entrar
  await page.locator('ion-tab-button[tab="nuevo"]').click();
  await expect(page.getByRole('button', { name: 'Guardar reporte' })).toBeVisible();
  await page.locator('ion-tab-button[tab="reportes"]').click();
  await context.setOffline(true);
  await expect(page.getByText(/Sin conexión\. Tus reportes se guardan/)).toBeVisible();
  await captura(page, '07_sin_conexion', info.project.name);

  await page.locator('ion-tab-button[tab="nuevo"]').click();
  await llenarFormulario(page, 'Bache en calle Sur');
  await page.getByRole('button', { name: 'Guardar reporte' }).click();
  await expect(page).toHaveURL(/tabs\/reportes/);
  const nuevo = page.locator('ion-list[aria-label="Lista de reportes"] ion-item').first();
  await expect(nuevo).toContainText('Bache en calle Sur');
  await expect(nuevo).toContainText('Por enviar');
  await captura(page, '08_pendiente', info.project.name);

  await context.setOffline(false);
  await expect(nuevo).not.toContainText('Por enviar', { timeout: 15_000 });
  await captura(page, '09_sincronizado', info.project.name);
});

test('detalle: editar y eliminar con confirmación', async ({ page }, info) => {
  await irA(page, '/');
  await page.locator('ion-list[aria-label="Lista de reportes"] ion-item').first().click();
  await expect(page).toHaveURL(/\/reporte\//);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Reporte de ejemplo');
  await captura(page, '10_detalle', info.project.name);

  await page.getByRole('button', { name: 'Editar' }).click();
  await page.locator('ion-input[formcontrolname="titulo"] input').fill('Título corregido del reporte');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Título corregido del reporte');

  await page.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.locator('ion-alert')).toBeVisible();
  await captura(page, '11_confirmar_eliminar', info.project.name);
  await page.locator('ion-alert button', { hasText: 'Eliminar' }).click();
  await expect(page).toHaveURL(/tabs\/reportes/);
  await expect(page.getByText('Título corregido del reporte')).toHaveCount(0);
});

test('impide guardar un reporte duplicado', async ({ page }) => {
  await irA(page, '/tabs/nuevo');
  await llenarFormulario(page, 'Basura acumulada en la plaza');
  await page.getByRole('button', { name: 'Guardar reporte' }).click();
  await expect(page).toHaveURL(/tabs\/reportes/);
  await page.locator('ion-tab-button[tab="nuevo"]').click();
  await llenarFormulario(page, 'Basura acumulada en la plaza');
  await page.getByRole('button', { name: 'Guardar reporte' }).click();
  await expect(page.getByText(/Ya enviaste un reporte igual/)).toBeVisible();
  await expect(page).toHaveURL(/tabs\/nuevo/);
});

test('resumen y ajustes de accesibilidad', async ({ page }, info) => {
  await irA(page, '/tabs/resumen');
  await expect(page.getByRole('heading', { name: 'Por categoría' })).toBeVisible();
  await captura(page, '12_resumen', info.project.name);
  await irA(page, '/ajustes');
  await page.getByText('Texto grande').click();
  await expect(page.locator('html')).toHaveClass(/large-text/);
  await page.getByText('Alto contraste').click();
  await expect(page.locator('html')).toHaveClass(/high-contrast/);
  await captura(page, '13_ajustes_alto_contraste', info.project.name);
});

for (const [nombre, ruta] of [
  ['lista', '/'],
  ['nuevo reporte', '/tabs/nuevo'],
  ['resumen', '/tabs/resumen'],
  ['ajustes', '/ajustes'],
] as const) {
  test(`accesibilidad (axe, WCAG 2.1 AA): ${nombre}`, async ({ page }) => {
    await irA(page, ruta);
    await page.waitForTimeout(1200);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const resumen = r.violations.map(v => `${v.id} (${v.impact}): ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | ')}`);
    expect(resumen).toEqual([]);
  });
}

test('objetivos táctiles de al menos 44 px', async ({ page }) => {
  await irA(page, '/');
  await expect(page.locator('ion-list[aria-label="Lista de reportes"] ion-item').first()).toBeVisible();
  const medidas = await page.evaluate(() => {
    const sel = ['ion-tab-button', 'ion-fab-button', 'ion-chip', 'ion-menu-button', 'ion-list[aria-label="Lista de reportes"] ion-item'];
    return sel.flatMap(s =>
      Array.from(document.querySelectorAll(s)).slice(0, 3).map(e => {
        const r = e.getBoundingClientRect();
        return { s, alto: Math.round(r.height), ancho: Math.round(r.width) };
      })
    );
  });
  const chicos = medidas.filter(m => m.alto < 44 || m.ancho < 44);
  expect(chicos).toEqual([]);
});

test('evidencia con los servicios reales (registro de red)', async ({ browser }, info) => {
  test.skip(!info.project.name.includes('Pixel 7'), 'el registro de red se toma una sola vez');
  const context = await browser.newContext({
    permissions: ['geolocation', 'camera'],
    geolocation: { latitude: -33.4489, longitude: -70.6693, accuracy: 20 },
    locale: 'es-CL',
    viewport: { width: 412, height: 915 },
  });
  const page = await context.newPage();
  const filas: { metodo: string; url: string; estado: number; ms: number; bytes: number; tipo: string }[] = [];
  page.on('requestfinished', async req => {
    const url = req.url();
    if (!/jsonplaceholder|nominatim|open-meteo/.test(url)) return;
    const resp = await req.response();
    const t = req.timing();
    const cuerpo = await resp?.body().catch(() => Buffer.alloc(0));
    filas.push({ metodo: req.method(), url, estado: resp?.status() ?? 0, ms: Math.round(t.responseEnd), bytes: cuerpo?.length ?? 0, tipo: req.resourceType() });
  });
  await irA(page, '/');
  await expect(page.locator('ion-list[aria-label="Lista de reportes"] ion-item').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('ion-tab-button[tab="nuevo"]').click();
  await llenarFormulario(page, 'Poste inclinado en avenida');
  await page.getByRole('button', { name: /usar mi ubicación/i }).click();
  await expect(page.getByText(/GPS:/)).toBeVisible();
  await page.waitForTimeout(6000); // da tiempo a la dirección y al clima reales
  await page.screenshot({ path: 'e2e-capturas/real__formulario_con_datos_reales.png' });
  await page.getByRole('button', { name: 'Guardar reporte' }).click();
  await expect(page).toHaveURL(/tabs\/reportes/);
  await page.waitForTimeout(2000);
  writeFileSync('e2e-capturas/red-real.json', JSON.stringify(filas.filter(f => f.url.includes('?') || f.metodo !== 'GET' || true), null, 2));
  await context.close();
  expect(filas.some(f => f.url.includes('jsonplaceholder') && f.metodo === 'GET' && f.estado === 200)).toBe(true);
});
