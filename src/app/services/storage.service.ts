import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { DataCrypto } from '../core/crypto';
import { logger } from '../core/logger';

/**
 * Almacenamiento local persistente con Capacitor Preferences (SharedPreferences en Android, UserDefaults en iOS,
 * localStorage en el navegador), funciona sin internet. Todo lo que se guarda va cifrado con AES-GCM (ver
 * DataCrypto): quien copie el almacenamiento del teléfono no puede leer las tareas ni las fotos.
 * Los datos guardados antes del cifrado (Unidad 2) se siguen leyendo y se cifran la próxima vez que se guardan.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly crypto = new DataCrypto();

  async get<T>(key: string, fallback: T): Promise<T> {
    const { value } = await Preferences.get({ key });
    if (value === null) {
      return fallback;
    }
    try {
      const text = this.crypto.isEncrypted(value) ? await this.crypto.decrypt(value) : value;
      return JSON.parse(text) as T;
    } catch {
      // Dato corrupto, alterado o cifrado con otra clave: no se entrega y la app parte de cero en vez de romperse.
      logger.error('storage', `No se pudo leer "${key}": dato alterado o ilegible.`);
      return fallback;
    }
  }

  async set(key: string, value: unknown): Promise<void> {
    await Preferences.set({ key, value: await this.crypto.encrypt(JSON.stringify(value)) });
  }

  async remove(key: string): Promise<void> {
    await Preferences.remove({ key });
  }
}
