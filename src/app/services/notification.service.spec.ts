import { TestBed } from '@angular/core/testing';
import { IS_NATIVE, LOCAL_PLUGIN, NotificationService, PUSH_PLUGIN } from './notification.service';

/** Doble del plugin push: registra los listeners para dispararlos desde la prueba. */
function fakePush(permission: 'granted' | 'denied' | 'prompt') {
  const listeners: Record<string, (value: unknown) => void> = {};
  return {
    listeners,
    registered: 0,
    async checkPermissions() {
      return { receive: permission };
    },
    async requestPermissions() {
      return { receive: 'granted' as const };
    },
    async register() {
      this.registered++;
    },
    async addListener(name: string, fn: (value: unknown) => void) {
      listeners[name] = fn;
    },
  };
}

function setup(native: boolean, push = fakePush('granted')) {
  const scheduled: unknown[] = [];
  const local = {
    async requestPermissions() {
      return { display: 'granted' };
    },
    async schedule(options: unknown) {
      scheduled.push(options);
    },
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: IS_NATIVE, useValue: native },
      { provide: PUSH_PLUGIN, useValue: push },
      { provide: LOCAL_PLUGIN, useValue: local },
    ],
  });
  return { service: TestBed.inject(NotificationService), push, scheduled };
}

describe('NotificationService', () => {
  it('en el teléfono pide permiso, llama a register() y guarda el token', async () => {
    const { service, push } = setup(true, fakePush('prompt'));
    expect(await service.enable()).toBe('activo');
    expect(push.registered).toBe(1);
    push.listeners['registration']({ value: 'token-fcm' });
    expect(service.token()).toBe('token-fcm');
  });

  it('muestra las notificaciones recibidas', async () => {
    const { service, push } = setup(true);
    await service.enable();
    push.listeners['pushNotificationReceived']({ title: 'Hola', body: 'Mundo' });
    expect(service.received()[0]).toMatchObject({ title: 'Hola', body: 'Mundo', source: 'push' });
  });

  it('con el permiso denegado no registra', async () => {
    const { service, push } = setup(true, fakePush('denied'));
    expect(await service.enable()).toBe('denegado');
    expect(push.registered).toBe(0);
  });

  it('un rechazo del registro queda como error', async () => {
    const { service, push } = setup(true);
    await service.enable();
    push.listeners['registrationError']({ error: 'sin google-services.json' });
    expect(service.status()).toBe('error');
  });

  it('en el navegador queda en modo demostración y permite simular', async () => {
    const { service, push } = setup(false);
    expect(await service.enable()).toBe('demo');
    service.simulate('Prueba', 'Cuerpo');
    expect(push.registered).toBe(0);
    expect(service.received()[0].source).toBe('simulada');
  });

  it('programa el recordatorio local solo para fechas futuras', async () => {
    const { service, scheduled } = setup(true);
    expect(await service.remind(1, 'Pasada', '2000-01-01T00:00:00Z')).toBe(false);
    expect(await service.remind(2, 'Futura', new Date(Date.now() + 60_000).toISOString())).toBe(true);
    expect(scheduled).toHaveLength(1);
  });
});
