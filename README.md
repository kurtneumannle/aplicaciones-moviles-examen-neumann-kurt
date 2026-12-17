# Mis Tareas · examen transversal

Aplicación móvil de tareas con Ionic 9, Angular 22 y Capacitor 8. Examen transversal de Desarrollo de Aplicaciones Móviles (IPSS). Amplía la versión de la Unidad 3 (cámara, GPS, cifrado, usuarios y servicio web) con **notificaciones push, calendario externo y accesibilidad**.

## Ejecutar

```bash
npm install
npx ionic serve --port=8100     # o: npx ng serve --port 8100
```

Abrir `http://localhost:8100`, crear una cuenta (se guarda solo en el navegador) y usar el ícono de engranaje para entrar a **Ajustes**. Funciona sin ninguna cuenta ni credencial: el calendario y las notificaciones parten en modo de ejemplo.

## Funcionalidades del examen

| Funcionalidad | Cómo funciona | Modo de ejemplo |
|---|---|---|
| Notificaciones push | `@capacitor/push-notifications`: permisos, `register()`, token y eventos de recepción y de toque (`notification.service.ts`) | En el navegador no existe FCM nativo: el botón «Simular notificación» entra por el mismo camino |
| Recordatorios | `@capacitor/local-notifications`, programados en la fecha de la tarea; llegan con la app en segundo plano (teléfono) | En el navegador, temporizador mientras la app está abierta |
| Calendario externo | Google Calendar API v3: `GET` para importar y `POST` para crear eventos (`calendar.service.ts`); sin duplicados; se guarda en el dispositivo | `environment.calendar.demo = true`: un interceptor HTTP responde con eventos ficticios |
| Accesibilidad | WCAG 2.1 AA: idioma, zoom permitido, nombres accesibles, encabezados, foco visible, área táctil de 44 px, mensajes con `aria-live`, texto grande y alto contraste | — |

## Conectar los servicios reales

Estos pasos requieren cuentas propias y **no se han probado** en este proyecto (sin teléfono Android ni proyecto Firebase o Google Cloud).

**Push (Firebase Cloud Messaging, Android)**

1. Crear un proyecto en Firebase y registrar la app `cl.ipss.neumann.mistareas`.
2. `npm run build && npx cap add android && npx cap sync`.
3. Copiar `google-services.json` en `android/app/` (está en `.gitignore`).
4. Ejecutar en un teléfono (`npx cap run android`), activar las notificaciones en Ajustes y usar el token que aparece para enviar un mensaje de prueba desde la consola de Firebase.
5. Android 13 o superior pide `POST_NOTIFICATIONS`; la app solicita el permiso al activar.

**Calendario**

1. Habilitar Google Calendar API en Google Cloud y obtener un token OAuth 2.0 con el alcance `calendar.events`.
2. Poner `demo: false` en `src/environments/environment*.ts`.
3. Pegar el token en Ajustes. Queda solo en memoria: no se guarda ni se sube al repositorio.

## Pruebas

```bash
npx ng test --watch=false   # 72 unitarias (Vitest)
npm run e2e                 # 13 pruebas en 4 dispositivos emulados (Playwright, usa Microsoft Edge)
npx ng lint
```

Las pruebas de extremo a extremo incluyen auditorías con axe-core (reglas WCAG 2.1 A y AA) en ingreso, tareas y ajustes, también en alto contraste, y una prueba de uso solo con teclado. Para emuladores Android con Appium ver `appium/README.md` (no ejecutado).

## Estructura

```
src/app/
  core/       cifrado, registro, manejo de errores, calendario de ejemplo (interceptor)
  services/   notification, calendar, accessibility, task, auth, api, camera, location, storage
  home/       tareas con foto, ubicación, fecha y botón «Añadir al calendario»
  settings/   notificaciones, calendario y accesibilidad
  login/      ingreso y registro
```

## Autor

Kurt Neumann Lewis, Ingeniería en Informática, IPSS.
