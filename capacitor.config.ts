import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // El appId debe coincidir con el paquete registrado en Firebase para recibir notificaciones push.
  appId: 'cl.ipss.neumann.mistareas',
  appName: 'Mis Tareas',
  webDir: 'www',
  plugins: {
    // Con la app abierta, el push igual se muestra como aviso del sistema
    PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] },
  },
};

export default config;
