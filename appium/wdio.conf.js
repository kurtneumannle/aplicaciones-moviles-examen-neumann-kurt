// Configuración de WebdriverIO + Appium (UiAutomator2) para correr la app en los emuladores de avd-setup.ps1.
// Antes: npx ionic build && npx cap add android && npx cap sync android && (compilar el APK con Android Studio o gradlew assembleDebug)
const AVDS = [
  { avd: 'todo_pixel7_api34', version: '14' },
  { avd: 'todo_pixel4_api30', version: '11' },
  { avd: 'todo_nexus5_api26', version: '8.0' },
];

exports.config = {
  runner: 'local',
  specs: ['./specs/**/*.js'],
  maxInstances: 1,
  hostname: '127.0.0.1',
  port: 4723,
  path: '/',
  framework: 'mocha',
  mochaOpts: { timeout: 120000 },
  reporters: ['spec'],
  capabilities: AVDS.map(({ avd, version }) => ({
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:avd': avd,
    'appium:platformVersion': version,
    'appium:app': process.env.APK_PATH || '../android/app/build/outputs/apk/debug/app-debug.apk',
    'appium:autoGrantPermissions': true,
    'appium:newCommandTimeout': 240,
  })),
};
