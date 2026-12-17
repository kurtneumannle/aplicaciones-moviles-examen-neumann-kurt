import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

const KEY = 'a11y';

/** Preferencias de accesibilidad: texto grande y alto contraste. Se recuerdan en el dispositivo. */
@Injectable({ providedIn: 'root' })
export class AccessibilityService {
  private document = inject(DOCUMENT);
  readonly largeText = signal(false);
  readonly highContrast = signal(false);

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { largeText?: boolean; highContrast?: boolean };
      this.largeText.set(!!saved.largeText);
      this.highContrast.set(!!saved.highContrast);
    } catch {
      // preferencia dañada: se usan los valores por defecto
    }
    this.apply();
  }

  setLargeText(value: boolean): void {
    this.largeText.set(value);
    this.apply();
  }

  setHighContrast(value: boolean): void {
    this.highContrast.set(value);
    this.apply();
  }

  private apply(): void {
    const root = this.document.documentElement;
    root.classList.toggle('large-text', this.largeText());
    root.classList.toggle('high-contrast', this.highContrast());
    try {
      localStorage.setItem(KEY, JSON.stringify({ largeText: this.largeText(), highContrast: this.highContrast() }));
    } catch {
      // sin almacenamiento disponible: la preferencia dura hasta cerrar la app
    }
  }
}
