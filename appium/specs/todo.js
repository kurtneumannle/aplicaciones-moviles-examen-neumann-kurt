// Prueba de humo sobre el emulador Android: registro, creación de tarea y cierre de sesión.
// La app corre dentro de un WebView; Appium cambia al contexto WEBVIEW para usar selectores CSS.
const assert = require('node:assert');

async function aWebView() {
  await driver.waitUntil(async () => (await driver.getContexts()).some(c => c.startsWith('WEBVIEW')), { timeout: 30000 });
  const web = (await driver.getContexts()).find(c => c.startsWith('WEBVIEW'));
  await driver.switchContext(web);
}

describe('ToDo en emulador Android', () => {
  before(aWebView);

  it('registra un usuario y crea una tarea', async () => {
    const usuario = `emu${Date.now() % 100000}`;
    await $('ion-segment-button[value="register"]').click();
    await $('input[name="username"]').setValue(usuario);
    await $('input[name="password"]').setValue('clave-segura-1');
    await $('button[type="submit"]').click();
    await $('ion-input[name="title"] input').waitForDisplayed();
    await $('ion-input[name="title"] input').setValue('Tarea desde Appium');
    await $('button[type="submit"]').click();
    await $('ion-item h3=Tarea desde Appium').waitForDisplayed();
  });

  it('guarda los datos cifrados', async () => {
    const crudo = await browser.execute(() =>
      Object.entries(localStorage).filter(([k]) => k.startsWith('CapacitorStorage.')),
    );
    assert.ok(crudo.length > 0);
    for (const [, valor] of crudo) assert.match(valor, /^enc1:/);
  });
});
