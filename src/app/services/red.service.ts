import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { Network } from '@capacitor/network';
import { Subject } from 'rxjs';

/** Estado de conexión. Se envuelve en un objeto simple porque Angular intenta destruir los proxies de Capacitor. */
export interface RedPlugin {
  getStatus(): Promise<{ connected: boolean }>;
  addListener(cb: (s: { connected: boolean }) => void): Promise<unknown>;
}
export const NETWORK_PLUGIN = new InjectionToken<RedPlugin>('NETWORK_PLUGIN', {
  factory: () => ({
    getStatus: () => Network.getStatus(),
    addListener: cb => Network.addListener('networkStatusChange', cb),
  }),
});

/** Patrón Observer: avisa a quien quiera saber si hay conexión (señal para las vistas, Subject para los servicios). */
@Injectable({ providedIn: 'root' })
export class RedService {
  private readonly plugin = inject(NETWORK_PLUGIN);
  private readonly _online = signal(true);
  readonly online = this._online.asReadonly();
  /** Emite cada vez que cambia la conexión (true = volvió internet). */
  readonly cambios = new Subject<boolean>();

  constructor() {
    void this.iniciar();
  }

  private async iniciar(): Promise<void> {
    try {
      this._online.set((await this.plugin.getStatus()).connected);
      await this.plugin.addListener(s => {
        this._online.set(s.connected);
        this.cambios.next(s.connected);
      });
    } catch {
      // sin plugin de red se asume conexión; las llamadas HTTP igual fallan solas si no hay internet
    }
  }
}
