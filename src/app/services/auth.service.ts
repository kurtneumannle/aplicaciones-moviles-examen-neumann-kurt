import { Injectable, signal, inject } from '@angular/core';
import { StoredUser } from '../models/user.model';
import { logger } from '../core/logger';
import { StorageService } from './storage.service';

const USERS_KEY = 'users';
const SESSION_KEY = 'session';
const PBKDF2_ITERATIONS = 100_000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 30_000;

/** Error de autenticación con un mensaje apto para mostrar al usuario. */
export class AuthError extends Error {}

/**
 * Autenticación básica local con varios usuarios por dispositivo. Cada usuario ve solo sus tareas.
 * Las claves se guardan como hash PBKDF2-SHA256 (100 000 iteraciones) con una sal aleatoria por usuario, nunca en
 * texto plano. PBKDF2 es lento a propósito: encarece probar claves por fuerza bruta. Tras 5 intentos fallidos el
 * ingreso de ese usuario se bloquea 30 segundos. Los usuarios de la Unidad 2 (SHA-256) siguen entrando y se
 * actualizan al ingresar. Con un servidor propio o Firebase/Auth0 se autenticaría contra él y se guardaría un token.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private storage = inject(StorageService);

  private readonly failures = new Map<string, { count: number; lockedUntil: number }>();
  private readonly _user = signal<string | null>(null);
  readonly currentUser = this._user.asReadonly();
  /** Se resuelve cuando ya se leyó la sesión guardada; los guards la esperan antes de decidir. */
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.restoreSession();
  }

  get isLoggedIn(): boolean {
    return this._user() !== null;
  }

  async register(username: string, password: string): Promise<void> {
    const name = this.normalize(username);
    if (!/^[a-z0-9_]{3,20}$/.test(name)) {
      throw new AuthError('El usuario debe tener entre 3 y 20 caracteres: letras, números o guion bajo.');
    }
    if (password.length < 6) {
      throw new AuthError('La clave debe tener al menos 6 caracteres.');
    }
    const users = await this.storage.get<StoredUser[]>(USERS_KEY, []);
    if (users.some(u => u.username === name)) {
      throw new AuthError('Ese usuario ya existe.');
    }
    const salt = this.randomSalt();
    users.push({ username: name, salt, hash: await this.pbkdf2(salt, password, PBKDF2_ITERATIONS), algo: 'pbkdf2-sha256', iterations: PBKDF2_ITERATIONS });
    await this.storage.set(USERS_KEY, users);
    await this.openSession(name);
  }

  async login(username: string, password: string): Promise<void> {
    const name = this.normalize(username);
    this.assertNotLocked(name);
    const users = await this.storage.get<StoredUser[]>(USERS_KEY, []);
    const user = users.find(u => u.username === name);
    // Mismo mensaje para "no existe" y "clave mala": no revela qué usuarios están registrados.
    if (!user || !(await this.verify(user, password))) {
      this.registerFailure(name);
      throw new AuthError('Usuario o clave incorrectos.');
    }
    this.failures.delete(name);
    if (user.algo !== 'pbkdf2-sha256') {
      // Usuario de la Unidad 2: se actualiza el hash al algoritmo nuevo ahora que conocemos la clave.
      user.salt = this.randomSalt();
      user.hash = await this.pbkdf2(user.salt, password, PBKDF2_ITERATIONS);
      user.algo = 'pbkdf2-sha256';
      user.iterations = PBKDF2_ITERATIONS;
      await this.storage.set(USERS_KEY, users);
      logger.info('auth', 'Hash de un usuario actualizado a PBKDF2.');
    }
    await this.openSession(name);
  }

  async logout(): Promise<void> {
    this._user.set(null);
    await this.storage.remove(SESSION_KEY);
  }

  private async restoreSession(): Promise<void> {
    const saved = await this.storage.get<string | null>(SESSION_KEY, null);
    if (saved) {
      this._user.set(saved);
    }
  }

  private async openSession(name: string): Promise<void> {
    this._user.set(name);
    await this.storage.set(SESSION_KEY, name);
  }

  private normalize(username: string): string {
    return username.trim().toLowerCase();
  }

  private randomSalt(): string {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }

  private async verify(user: StoredUser, password: string): Promise<boolean> {
    const calculated =
      user.algo === 'pbkdf2-sha256'
        ? await this.pbkdf2(user.salt, password, user.iterations ?? PBKDF2_ITERATIONS)
        : await this.legacySha256(user.salt, password);
    return this.sameText(calculated, user.hash);
  }

  /** Comparación que no se corta en la primera diferencia, para no filtrar cuánto coincide el hash. */
  private sameText(a: string, b: string): boolean {
    if (a.length !== b.length) {
      return false;
    }
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  private assertNotLocked(name: string): void {
    const state = this.failures.get(name);
    if (state && state.lockedUntil > Date.now()) {
      const seconds = Math.ceil((state.lockedUntil - Date.now()) / 1000);
      logger.warn('auth', 'Ingreso bloqueado temporalmente por demasiados intentos fallidos.');
      throw new AuthError(`Demasiados intentos fallidos. Espera ${seconds} segundos e intenta de nuevo.`);
    }
  }

  private registerFailure(name: string): void {
    const state = this.failures.get(name) ?? { count: 0, lockedUntil: 0 };
    state.count += 1;
    if (state.count >= MAX_FAILED_ATTEMPTS) {
      state.count = 0;
      state.lockedUntil = Date.now() + LOCK_MS;
    }
    this.failures.set(name, state);
  }

  private async pbkdf2(salt: string, password: string, iterations: number): Promise<string> {
    const enc = new TextEncoder();
    const material = await globalThis.crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await globalThis.crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations },
      material,
      256,
    );
    return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('');
  }

  private async legacySha256(salt: string, password: string): Promise<string> {
    const data = new TextEncoder().encode(salt + password);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  }
}
