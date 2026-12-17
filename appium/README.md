# Emuladores Android y pruebas con Appium

Estado: **escritos pero no ejecutados**. El equipo donde se desarrolló esta unidad no tiene Android SDK instalado, así que
los emuladores de este directorio no se pudieron arrancar. Las pruebas que sí se ejecutaron están en `../e2e` (Playwright
con dispositivos emulados) y en `../src` (pruebas unitarias).

## Pasos

1. Instalar Android Studio y definir `ANDROID_HOME`.
2. `powershell -File appium/avd-setup.ps1` crea tres emuladores: Android 14 (Pixel 7), Android 11 (Pixel 4) y Android 8 (Nexus 5).
3. Compilar la app: `npx ionic build && npx cap add android && npx cap sync android`, y generar el APK (`gradlew assembleDebug`).
4. `npm i -g appium && appium driver install uiautomator2 && appium` (servidor en el puerto 4723).
5. En otra terminal, dentro de `appium/`: `npm i -D webdriverio @wdio/cli @wdio/mocha-framework @wdio/spec-reporter && npx wdio run wdio.conf.js`.

La ubicación del GPS se simula con `adb emu geo fix -70.6693 -33.4489`.
