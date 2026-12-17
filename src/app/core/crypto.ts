import { logger } from './logger';

const DB_NAME = 'todo-secure';
const STORE = 'keys';
const KEY_ID = 'datos-v1';
const PREFIX = 'enc1:';

function toBase64(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach(b => (s += String.fromCharCode(b)));
  return btoa(s);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const bin = atob(text);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Cifrado de los datos guardados en el dispositivo con AES-256-GCM (Web Crypto). GCM cifra y además detecta
 * cualquier alteración del texto cifrado. La clave se genera una vez en el dispositivo como "no extraíble" y se
 * guarda en IndexedDB: el código de la app puede usarla pero nadie puede leer sus bytes, y no viaja con el texto
 * cifrado. Cada cifrado usa un vector de inicialización (IV) nuevo.
 */
export class DataCrypto {
  private keyPromise: Promise<CryptoKey> | null = null;

  isEncrypted(value: string): boolean {
    return value.startsWith(PREFIX);
  }

  async encrypt(plain: string): Promise<string> {
    const key = await this.key();
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const data = new TextEncoder().encode(plain);
    const cipher = new Uint8Array(await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data));
    return `${PREFIX}${toBase64(iv)}:${toBase64(cipher)}`;
  }

  /** Lanza si el texto fue alterado o la clave no corresponde. */
  async decrypt(value: string): Promise<string> {
    const [ivText, cipherText] = value.slice(PREFIX.length).split(':');
    if (!ivText || !cipherText) {
      throw new Error('Formato cifrado inválido');
    }
    const key = await this.key();
    const plain = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(ivText) }, key, fromBase64(cipherText));
    return new TextDecoder().decode(plain);
  }

  private key(): Promise<CryptoKey> {
    this.keyPromise ??= this.loadOrCreateKey();
    return this.keyPromise;
  }

  private async loadOrCreateKey(): Promise<CryptoKey> {
    const db = await this.openDb();
    if (db) {
      const saved = await this.idb<CryptoKey | undefined>(db, 'readonly', s => s.get(KEY_ID));
      if (saved) {
        return saved;
      }
    }
    const key = await globalThis.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    if (db) {
      await this.idb(db, 'readwrite', s => s.put(key, KEY_ID));
    } else {
      logger.warn('crypto', 'IndexedDB no disponible: la clave de cifrado solo dura esta sesión.');
    }
    return key;
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    return new Promise(resolve => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  private idb<T>(db: IDBDatabase, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    return new Promise((resolve, reject) => {
      const req = op(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    });
  }
}
