import { expect, Page, test } from '@playwright/test';

const PREFIJO = 'CapacitorStorage.'; // prefijo de Capacitor Preferences en el navegador

function nombreSeguro(project: string): string {
  return project.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
}

async function registrar(page: Page, usuario: string, clave = 'clave-segura-1') {
  await page.goto('/');
  await page.getByRole('tab', { name: /registrarme/i }).or(page.locator('ion-segment-button[value="register"]')).first().click();
  await page.getByLabel('Usuario').fill(usuario);
  await page.getByLabel('Clave').fill(clave);
  await page.getByRole('button', { name: /crear cuenta/i }).click();
  await expect(page.getByText(`Usuario: ${usuario}`)).toBeVisible();
}

async function agregarTarea(page: Page, titulo: string, descripcion = 'Descripción de prueba') {
  await page.getByLabel('Título').fill(titulo);
  await page.getByLabel('Descripción').fill(descripcion);
  await page.getByRole('button', { name: /agregar tarea/i }).click();
  await expect(page.locator('ion-item h3', { hasText: titulo })).toBeVisible();
}

test.describe('Flujo principal en el dispositivo emulado', () => {
  test('registro, tarea con foto y ubicación GPS, y captura de la pantalla', async ({ page }, info) => {
    await registrar(page, `user${Date.now() % 100000}`);
    await page.getByLabel('Título').fill('Revisar sensor de temperatura');
    await page.getByLabel('Descripción').fill('Tarea con foto y GPS');

    // En el navegador la cámara es un componente web (PWA Elements) alimentado por la cámara simulada del emulador.
    await page.getByRole('button', { name: /tomar foto/i }).click();
    await page.locator('pwa-camera-modal-instance .shutter').first().click();
    await page.locator('pwa-camera-modal-instance .accept-use').click();
    await expect(page.getByAltText('Foto adjunta a la tarea')).toBeVisible();

    await page.getByRole('button', { name: /agregar tarea/i }).click();
    const item = page.locator('ion-item', { hasText: 'Revisar sensor de temperatura' });
    await expect(item.getByAltText('Foto de la tarea')).toBeVisible();
    await expect(item).toContainText('-33.44'); // latitud entregada por la geolocalización emulada
    await expect(item).toContainText('-70.66');

    await page.screenshot({ path: `e2e-capturas/${nombreSeguro(info.project.name)}.png` });
  });

  test('la interfaz cabe en la pantalla (sin desplazamiento horizontal)', async ({ page }) => {
    await registrar(page, `ui${Date.now() % 100000}`);
    await agregarTarea(page, 'Un título largo para forzar el ajuste de línea en pantallas');
    const { ancho, visible } = await page.evaluate(() => ({
      ancho: document.documentElement.scrollWidth,
      visible: window.innerWidth,
    }));
    expect(ancho).toBeLessThanOrEqual(visible);
  });

  test('funciona sin internet y los datos sobreviven a recargar la página', async ({ page, context }) => {
    await registrar(page, `off${Date.now() % 100000}`);
    await context.setOffline(true);
    await agregarTarea(page, 'Tarea creada sin conexión');
    await context.setOffline(false); // recargar necesita el servidor de desarrollo; lo guardado ya está en el equipo
    await page.reload();
    await expect(page.locator('ion-item h3', { hasText: 'Tarea creada sin conexión' })).toBeVisible();
  });
});

test.describe('Pruebas de seguridad', () => {
  test('los datos se guardan cifrados: ni tareas, ni fotos, ni claves en texto plano', async ({ page }) => {
    const usuario = `sec${Date.now() % 100000}`;
    await registrar(page, usuario, 'una-clave-muy-secreta');
    await agregarTarea(page, 'Dato confidencial xyz123');

    const crudo = await page.evaluate(
      prefijo => Object.entries(localStorage).filter(([k]) => k.startsWith(prefijo)),
      PREFIJO,
    );
    expect(crudo.length).toBeGreaterThan(0);
    for (const [clave, valor] of crudo) {
      expect(valor, `la clave ${clave} debe estar cifrada`).toMatch(/^enc1:/);
      expect(valor).not.toContain('confidencial');
      expect(valor).not.toContain('una-clave-muy-secreta');
    }
  });

  test('XSS: un título con código HTML se muestra como texto y no se ejecuta', async ({ page }) => {
    await registrar(page, `xss${Date.now() % 100000}`);
    const ataque = '<img src=x onerror=window.__xss=1>';
    await agregarTarea(page, ataque);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    await expect(page.locator('ion-item h3').first()).toContainText('<img src=x');
  });

  test('manipulación del almacenamiento: un dato alterado se descarta sin romper la app', async ({ page }) => {
    const usuario = `tam${Date.now() % 100000}`;
    await registrar(page, usuario);
    await agregarTarea(page, 'Tarea que será alterada');
    await page.evaluate(
      ([prefijo, user]) => {
        const k = `${prefijo}tasks:${user}`;
        const v = localStorage.getItem(k);
        if (v) localStorage.setItem(k, v.slice(0, -6) + 'AAAAAA');
      },
      [PREFIJO, usuario],
    );
    await page.reload();
    await expect(page.getByText(`Usuario: ${usuario}`)).toBeVisible();
    await expect(page.locator('ion-item h3', { hasText: 'Tarea que será alterada' })).toHaveCount(0);
    const errores = await page.evaluate(() =>
      ((window as unknown as { __todoLog: { level: string; context: string }[] }).__todoLog ?? []).filter(
        e => e.level === 'error' && e.context === 'storage',
      ).length,
    );
    expect(errores).toBeGreaterThan(0); // el incidente quedó en el registro para depurar
  });

  test('fuerza bruta: tras 5 claves incorrectas el ingreso se bloquea', async ({ page }) => {
    const usuario = `fb${Date.now() % 100000}`;
    await registrar(page, usuario, 'clave-correcta-1');
    await page.getByRole('button', { name: /cerrar sesión/i }).click();
    for (let i = 0; i < 5; i++) {
      await page.getByLabel('Usuario').fill(usuario);
      await page.getByLabel('Clave').fill(`mala-${i}`);
      await page.locator('form').getByRole('button', { name: /^ingresar$/i }).click();
      await expect(page.getByRole('alert')).toContainText(/incorrectos|Demasiados/);
    }
    await page.getByLabel('Clave').fill('clave-correcta-1');
    await page.locator('form').getByRole('button', { name: /^ingresar$/i }).click();
    await expect(page.getByRole('alert')).toContainText('Demasiados intentos');
  });

  test('sin sesión no se puede abrir /home', async ({ page }) => {
    await page.goto('/home');
    await expect(page.getByRole('heading', { name: /ingresa a tu cuenta/i })).toBeVisible();
  });
});
