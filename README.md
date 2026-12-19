# GeoReporte

App móvil para **reportar incidencias urbanas en terreno** (baches, luminarias, basura, seguridad): foto con la cámara, ubicación GPS, dirección y clima del lugar, y envío a una API REST con cola cuando no hay internet. Examen transversal de *Desarrollo de Aplicaciones Móviles* (IPSS, 2026 T3). Autor: Kurt Neumann Lewis.

Ionic 9 · Angular 22 · Capacitor 8 · TypeScript · RxJS y signals.

## Qué hace

| Pantalla | Contenido |
|---|---|
| Pestañas (`ion-tabs`) | **Reportes**, **Nuevo** y **Resumen** |
| Reportes | Lista con miniatura, prioridad y estado de envío; buscador con espera, filtro por categoría, pull-to-refresh, scroll infinito, esqueletos de carga y estados vacío y de error con acción |
| Nuevo | Formulario reactivo con validaciones, foto (cámara), GPS y enriquecimiento automático (dirección y clima) |
| Detalle `/reporte/:id` | Ver, editar y eliminar con confirmación |
| Resumen | Cifras por categoría y prioridad; enlace al mapa de cada reporte |
| Menú lateral (`ion-menu`) | Navegación, sincronizar ahora, ajustes y acerca de |
| Ajustes | Texto grande, alto contraste, sincronizar y borrar datos locales |

## Ejecutar

```bash
npm install
npx ionic serve --port=8100        # o: npx ng serve --port 8100
```

No necesita cuentas ni claves. Servicios que usa (todos HTTPS y públicos):

| Servicio | Para qué | Archivo |
|---|---|---|
| `https://jsonplaceholder.typicode.com/posts` | API REST de reportes: `GET` (paginado), `POST`, `PATCH`, `DELETE` | `src/app/services/reportes-api.service.ts` |
| `https://nominatim.openstreetmap.org/reverse` | Dirección a partir del GPS | `src/app/services/enriquecimiento.service.ts` |
| `https://api.open-meteo.com/v1/forecast` | Temperatura y estado del tiempo en el punto | `src/app/services/enriquecimiento.service.ts` |

**JSONPlaceholder responde como un servicio real pero no guarda lo que recibe.** Por eso la app es *offline-first*: la copia cifrada del teléfono es la fuente de lectura y el servidor solo recibe los cambios.

### Cambiar de servidor

Para usar un servidor con persistencia real (MockAPI, Supabase, Firebase REST) se cambia `apiUrl` en `src/environments/environment.ts` por la URL de un recurso con campos `title`, `body`, `userId` y los extra `categoria`, `prioridad`, `lat`, `lng`. El adaptador está aislado en `ReportesApiService`.

## Android e iOS

```bash
npm run build
npx cap sync
npx cap open android      # Android Studio
npx cap open ios          # Xcode (solo en Mac)
```

Permisos declarados: `android/app/src/main/AndroidManifest.xml` (INTERNET, ACCESS_NETWORK_STATE, CAMERA, ACCESS_COARSE/FINE_LOCATION, VIBRATE) e `ios/App/App/Info.plist` (`NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSPhotoLibraryAddUsageDescription`, `NSLocationWhenInUseUsageDescription`). **La app no se probó en un emulador Android ni en un teléfono**: no hay Android SDK en el equipo de desarrollo. Las pruebas usan emulación de dispositivos en el navegador (abajo).

## Pruebas

```bash
npx ng test --watch=false     # 52 pruebas unitarias (Vitest)
npx playwright test           # 49 pruebas de extremo a extremo + 3 omitidas a propósito
```

Las e2e corren en 4 dispositivos emulados (Pixel 7, Galaxy S9+, iPhone 14, iPad) con geolocalización y cámara simuladas, auditan accesibilidad con axe (WCAG 2.1 AA) y comprueban objetivos táctiles de 44 px. Guardan capturas en `e2e-capturas/` (ignorada por git; las elegidas están en `docs/capturas/`). `docs/red-real.json` es el registro de red de una ejecución con los servicios reales.

## Estructura

```
src/app/
  core/        interceptor HTTP, cifrado AES-GCM, registro de eventos
  models/      reporte.model.ts
  services/    reportes (fachada), reportes-api, enriquecimiento, camera, location, red, haptics, storage, accessibility
  tabs/ reportes/ nuevo/ detalle/ resumen/ ajustes/   páginas (componentes autónomos, carga diferida)
src/theme/variables.scss    sistema de diseño (jerarquía, ritmo, proporción, contraste)
e2e/                        pruebas de extremo a extremo
```
