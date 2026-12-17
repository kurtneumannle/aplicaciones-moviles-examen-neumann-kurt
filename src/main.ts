import { isDevMode } from '@angular/core';
import { defineCustomElements } from '@ionic/pwa-elements/loader';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';

import { AppModule } from './app/app.module';
import { logger } from './app/core/logger';

// En desarrollo se ve todo; en producción solo avisos y errores. El registro queda accesible desde la consola
// del navegador (window.__todoLog) para depurar en un emulador o dispositivo conectado con chrome://inspect.
logger.minLevel = isDevMode() ? 'debug' : 'warn';
(window as unknown as { __todoLog: unknown }).__todoLog = logger.entries;

// En el navegador la cámara de Capacitor necesita estos componentes web (en Android/iOS usa la cámara nativa).
// Sin ellos la captura falla con "Unable to load PWA Element 'pwa-camera-modal'" (error hallado en las pruebas).
defineCustomElements(window);

platformBrowserDynamic()
  .bootstrapModule(AppModule)
  .catch(err => logger.error('main', `No se pudo iniciar la app: ${String(err)}`));
