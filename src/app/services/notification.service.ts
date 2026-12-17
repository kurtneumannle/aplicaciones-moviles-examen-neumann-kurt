import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { logger } from '../core/logger';

type PushApi = Pick<typeof PushNotifications, 'checkPermissions' | 'requestPermissions' | 'register' | 'addListener'>;
type LocalApi = Pick<typeof LocalNotifications, 'requestPermissions' | 'schedule'>;

// Los plugins de Capacitor son proxies que responden a cualquier propiedad (incluido ngOnDestroy, que Angular
// invocaría al destruir el inyector). Por eso se entregan envueltos en un objeto con solo los métodos usados.
export const PUSH_PLUGIN = new InjectionToken<PushApi>('PUSH_PLUGIN', {
  factory: () => ({
    checkPermissions: () => PushNotifications.checkPermissions(),
    requestPermissions: () => PushNotifications.requestPermissions(),
    register: () => PushNotifications.register(),
    addListener: ((name: never, fn: never) => PushNotifications.addListener(name, fn)) as PushApi['addListener'],
  }),
});
export const LOCAL_PLUGIN = new InjectionToken<LocalApi>('LOCAL_PLUGIN', {
  factory: () => ({
    requestPermissions: () => LocalNotifications.requestPermissions(),
    schedule: options => LocalNotifications.schedule(options),
  }),
});
export const IS_NATIVE = new InjectionToken<boolean>('IS_NATIVE', { factory: () => Capacitor.isNativePlatform() });

export type PushStatus = 'inactivo' | 'activo' | 'demo' | 'denegado' | 'error';

export interface ReceivedNotification {
  title: string;
  body: string;
  at: string;
  source: 'push' | 'recordatorio' | 'simulada';
}

/**
 * Notificaciones push (Firebase Cloud Messaging a través de Capacitor) y recordatorios locales.
 * En el teléfono usa register() y los eventos del plugin; en el navegador no existe FCM nativo, así que
 * queda en modo demostración y la notificación se simula por el mismo camino de entrada.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private push = inject(PUSH_PLUGIN);
  private local = inject(LOCAL_PLUGIN);
  private native = inject(IS_NATIVE);

  readonly status = signal<PushStatus>('inactivo');
  readonly token = signal('');
  readonly received = signal<ReceivedNotification[]>([]);
  private listening = false;

  async enable(): Promise<PushStatus> {
    if (!this.native) {
      await this.askBrowserPermission();
      this.status.set('demo');
      return 'demo';
    }
    try {
      let permission = await this.push.checkPermissions();
      if (permission.receive === 'prompt' || permission.receive === 'prompt-with-rationale') {
        permission = await this.push.requestPermissions();
      }
      if (permission.receive !== 'granted') {
        this.status.set('denegado');
        return 'denegado';
      }
      await this.listen();
      await this.push.register();
      this.status.set('activo');
    } catch (e) {
      logger.error('push', `register falló: ${e instanceof Error ? e.message : e}`);
      this.status.set('error');
    }
    return this.status();
  }

  /** Simula la llegada de un push (solo demostración). */
  simulate(title = 'Recordatorio de tarea (ejemplo)', body = 'Tienes una tarea que vence hoy.'): void {
    this.add({ title, body, source: 'simulada' });
    this.showBrowserNotification(title, body);
  }

  /** Programa un aviso para la fecha de la tarea; funciona con la app en segundo plano (teléfono). */
  async remind(id: number, title: string, dueAt: string): Promise<boolean> {
    const at = new Date(dueAt);
    if (!(at.getTime() > Date.now())) {
      return false;
    }
    try {
      if (this.native) {
        const permission = await this.local.requestPermissions();
        if (permission.display !== 'granted') {
          return false;
        }
        await this.local.schedule({ notifications: [{ id, title: 'Tarea pendiente', body: title, schedule: { at } }] });
      } else {
        const wait = at.getTime() - Date.now();
        if (wait > 2_147_000_000) {
          return false; // límite de setTimeout
        }
        setTimeout(() => {
          this.add({ title: 'Tarea pendiente', body: title, source: 'recordatorio' });
          this.showBrowserNotification('Tarea pendiente', title);
        }, wait);
      }
      return true;
    } catch (e) {
      logger.warn('push', `recordatorio falló: ${e instanceof Error ? e.message : e}`);
      return false;
    }
  }

  private async listen(): Promise<void> {
    if (this.listening) {
      return;
    }
    this.listening = true;
    await this.push.addListener('registration', ({ value }) => this.token.set(value));
    await this.push.addListener('registrationError', err => {
      logger.error('push', `registro rechazado: ${JSON.stringify(err)}`);
      this.status.set('error');
    });
    await this.push.addListener('pushNotificationReceived', n =>
      this.add({ title: n.title ?? 'Notificación', body: n.body ?? '', source: 'push' }),
    );
    await this.push.addListener('pushNotificationActionPerformed', ({ notification: n }) =>
      this.add({ title: n.title ?? 'Notificación', body: n.body ?? '', source: 'push' }),
    );
  }

  private add(n: Omit<ReceivedNotification, 'at'>): void {
    this.received.update(list => [{ ...n, at: new Date().toISOString() }, ...list].slice(0, 20));
  }

  private async askBrowserPermission(): Promise<void> {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => undefined);
    }
  }

  private showBrowserNotification(title: string, body: string): void {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // En Chrome para Android solo se permite desde un service worker; la lista en pantalla igual se actualiza.
      }
    }
  }
}
