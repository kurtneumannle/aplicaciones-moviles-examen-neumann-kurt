import { Injectable, InjectionToken, inject } from '@angular/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export interface HapticsPlugin {
  impact(style: 'ligero' | 'fuerte'): Promise<void>;
  exito(): Promise<void>;
  error(): Promise<void>;
}
export const HAPTICS_PLUGIN = new InjectionToken<HapticsPlugin>('HAPTICS_PLUGIN', {
  factory: () => ({
    impact: s => Haptics.impact({ style: s === 'ligero' ? ImpactStyle.Light : ImpactStyle.Heavy }),
    exito: () => Haptics.notification({ type: NotificationType.Success }),
    error: () => Haptics.notification({ type: NotificationType.Error }),
  }),
});

/** Vibración de confirmación (periférico recomendado). Si el equipo no vibra, no pasa nada. */
@Injectable({ providedIn: 'root' })
export class HapticsService {
  private readonly plugin = inject(HAPTICS_PLUGIN);

  async exito(): Promise<void> {
    await this.seguro(() => this.plugin.exito());
  }
  async error(): Promise<void> {
    await this.seguro(() => this.plugin.error());
  }
  async toque(): Promise<void> {
    await this.seguro(() => this.plugin.impact('ligero'));
  }
  private async seguro(fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch {
      // dispositivo sin motor de vibración o navegador sin soporte
    }
  }
}
