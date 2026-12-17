import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas de extremo a extremo sobre dispositivos emulados (tamaño de pantalla, agente de usuario, pantalla táctil,
 * geolocalización y permisos). Usan Microsoft Edge/Chrome con el motor de emulación de dispositivos de DevTools,
 * que es la forma que recomienda Ionic para probar sin un teléfono. Para correrlas sobre emuladores Android reales
 * (AVD) con Appium ver `appium/README.md`.
 */
const chromium = (d: (typeof devices)[string]) => ({ ...d, defaultBrowserType: 'chromium' as const, channel: 'msedge' });

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'e2e-resultados.json' }]],
  use: {
    baseURL: 'http://localhost:4300',
    permissions: ['geolocation', 'camera'],
    geolocation: { latitude: -33.4489, longitude: -70.6693, accuracy: 20 }, // Santiago de Chile
    locale: 'es-CL',
    trace: 'retain-on-failure',
    launchOptions: {
      // Cámara simulada: Chrome entrega un video de prueba sin pedir el permiso en pantalla
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  webServer: {
    command: 'npx ng serve --port 4300',
    url: 'http://localhost:4300',
    reuseExistingServer: true,
    timeout: 180_000,
  },
  projects: [
    { name: 'Android - Pixel 7 (412x915)', use: chromium(devices['Pixel 7']) },
    { name: 'Android - Galaxy S9+ (320x658)', use: chromium(devices['Galaxy S9+']) },
    { name: 'iOS - iPhone 14 (390x664)', use: chromium(devices['iPhone 14']) },
    { name: 'Tableta - iPad (gen 7) (810x1080)', use: chromium(devices['iPad (gen 7)']) },
  ],
});
