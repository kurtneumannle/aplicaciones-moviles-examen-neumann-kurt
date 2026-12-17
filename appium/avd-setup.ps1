# Crea tres emuladores Android (AVD) para probar la app en distintas versiones y tamaños de pantalla.
# Requiere Android Studio (o las command-line tools) y ANDROID_HOME configurado.
#   Uso:  powershell -File appium/avd-setup.ps1
$sdk = "$env:ANDROID_HOME\cmdline-tools\latest\bin"
$imagenes = @(
  @{ nombre = 'todo_pixel7_api34';  api = 34; device = 'pixel_7' },   # Android 14, pantalla grande moderna
  @{ nombre = 'todo_pixel4_api30';  api = 30; device = 'pixel_4' },   # Android 11, versión intermedia
  @{ nombre = 'todo_nexus5_api26';  api = 26; device = 'Nexus 5' }    # Android 8, pantalla chica y versión mínima
)
foreach ($i in $imagenes) {
  & "$sdk\sdkmanager.bat" "system-images;android-$($i.api);google_apis;x86_64"
  & "$sdk\avdmanager.bat" create avd --force --name $i.nombre --device $i.device `
      --package "system-images;android-$($i.api);google_apis;x86_64"
}
# Arrancar uno:  & "$env:ANDROID_HOME\emulator\emulator.exe" -avd todo_pixel7_api34
# Ubicación simulada:  adb emu geo fix -70.6693 -33.4489
