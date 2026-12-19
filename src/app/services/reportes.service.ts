import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription, filter, firstValueFrom } from 'rxjs';
import { Categoria, Reporte, ReporteNuevo } from '../models/reporte.model';
import { logger } from '../core/logger';
import { RedService } from './red.service';
import { ReportesApiService } from './reportes-api.service';
import { StorageService } from './storage.service';

const CLAVE_REPORTES = 'reportes';
const CLAVE_BORRADOS = 'borrados';
const METROS_DUPLICADO = 50;

/** Se lanza cuando se intenta guardar un reporte que ya existe (mismo título y categoría, en el mismo lugar). */
export class DuplicadoError extends Error {
  constructor(readonly existente: Reporte) {
    super('Ya existe un reporte igual');
  }
}

export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Distancia en metros entre dos coordenadas (fórmula de Haversine). */
export function distanciaMetros(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/**
 * Fachada (patrón Facade) de todo lo que la app hace con los reportes: las páginas hablan solo con este servicio.
 *
 * Estrategia «offline-first»: la fuente de lectura es siempre la copia local (cifrada); la red solo la actualiza.
 * Crear, editar o borrar sin internet funciona igual: el cambio queda marcado como «pendiente» (cola de envío)
 * y se manda solo cuando vuelve la conexión.
 */
@Injectable({ providedIn: 'root' })
export class ReportesService {
  private api = inject(ReportesApiService);
  private storage = inject(StorageService);
  private red = inject(RedService);

  readonly reportes = signal<Reporte[]>([]);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly sincronizando = signal(false);
  readonly pendientes = computed(() => this.reportes().filter(r => r.sync === 'pendiente').length);

  /** Ids del servidor que se borraron sin conexión y falta avisarle. */
  private borrados: number[] = [];
  private cargado = false;
  private readonly suscripcion: Subscription;

  constructor() {
    // Observer: cuando vuelve internet se vacía la cola sin que la persona haga nada
    this.suscripcion = this.red.cambios.pipe(filter(online => online)).subscribe(() => void this.sincronizar());
  }

  /** Muestra lo guardado y, si hay red, lo actualiza. `forzar` descarga de nuevo (pull-to-refresh). */
  async cargar(forzar = false): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      await this.cargarLocal();
      if (!forzar && this.reportes().length > 0) {
        return;
      }
      if (!this.red.online()) {
        if (this.reportes().length === 0) {
          this.error.set('Sin conexión y sin reportes guardados.');
        }
        return;
      }
      try {
        const remotos = await firstValueFrom(this.api.listar(1, 20));
        this.fusionar(remotos);
        await this.guardar();
      } catch (e) {
        logger.warn('reportes', `No se pudo descargar: ${e instanceof Error ? e.message : e}`);
        if (this.reportes().length === 0) {
          this.error.set('No se pudo contactar al servidor.');
        }
      }
    } finally {
      this.cargando.set(false);
    }
  }

  obtener(id: string): Reporte | undefined {
    return this.reportes().find(r => r.id === id);
  }

  async crear(nuevo: ReporteNuevo): Promise<Reporte> {
    await this.cargarLocal();
    const duplicado = this.buscarDuplicado(nuevo);
    if (duplicado) {
      throw new DuplicadoError(duplicado);
    }
    const reporte: Reporte = {
      ...nuevo,
      id: ReportesService.nuevoId(),
      sync: 'pendiente',
      origen: 'local',
      creadoEn: new Date().toISOString(),
    };
    this.reportes.update(l => [reporte, ...l]);
    await this.guardar();
    if (this.red.online()) {
      await this.sincronizar();
    }
    return this.obtener(reporte.id) ?? reporte;
  }

  async actualizar(id: string, cambios: Partial<Pick<Reporte, 'titulo' | 'descripcion' | 'categoria' | 'prioridad'>>): Promise<void> {
    const actual = this.obtener(id);
    if (!actual) {
      return;
    }
    this.reemplazar({ ...actual, ...cambios, sync: 'pendiente' });
    await this.guardar();
    if (this.red.online()) {
      await this.sincronizar();
    }
  }

  async eliminar(id: string): Promise<void> {
    const actual = this.obtener(id);
    if (!actual) {
      return;
    }
    this.reportes.update(l => l.filter(r => r.id !== id));
    if (actual.remoteId) {
      this.borrados.push(actual.remoteId);
    }
    await this.guardar();
    if (this.red.online()) {
      await this.sincronizar();
    }
  }

  /** Envía lo pendiente: primero los borrados y luego las altas y cambios. Devuelve cuántos se enviaron y cuántos fallaron. */
  async sincronizar(): Promise<{ enviados: number; fallidos: number }> {
    if (this.sincronizando() || !this.red.online()) {
      return { enviados: 0, fallidos: 0 };
    }
    this.sincronizando.set(true);
    let enviados = 0;
    let fallidos = 0;
    try {
      for (const remoteId of [...this.borrados]) {
        try {
          await firstValueFrom(this.api.eliminar(remoteId));
          this.borrados = this.borrados.filter(x => x !== remoteId);
          enviados++;
        } catch {
          fallidos++;
        }
      }
      for (const r of this.reportes().filter(x => x.sync === 'pendiente')) {
        try {
          let remoteId = r.remoteId;
          if (remoteId) {
            await firstValueFrom(this.api.actualizar(remoteId, r));
          } else {
            remoteId = (await firstValueFrom(this.api.crear(r))).id;
          }
          const actual = this.obtener(r.id) ?? r;
          this.reemplazar({ ...actual, remoteId, sync: actual === r ? 'sincronizado' : 'pendiente' });
          enviados++;
        } catch {
          fallidos++;
        }
      }
      await this.guardar();
    } finally {
      this.sincronizando.set(false);
    }
    return { enviados, fallidos };
  }

  /** Borra todo lo guardado en el teléfono (Ajustes). */
  async limpiarLocal(): Promise<void> {
    this.reportes.set([]);
    this.borrados = [];
    await this.storage.remove(CLAVE_REPORTES);
    await this.storage.remove(CLAVE_BORRADOS);
  }

  /** Filtra por texto (sin tildes ni mayúsculas) y por categoría. */
  static filtrar(lista: Reporte[], texto: string, categoria: Categoria | null): Reporte[] {
    const t = normalizar(texto);
    return lista.filter(
      r => (!categoria || r.categoria === categoria) && (!t || normalizar(`${r.titulo} ${r.descripcion} ${r.direccion ?? ''}`).includes(t))
    );
  }

  private async cargarLocal(): Promise<void> {
    if (this.cargado) {
      return;
    }
    this.reportes.set(await this.storage.get<Reporte[]>(CLAVE_REPORTES, []));
    this.borrados = await this.storage.get<number[]>(CLAVE_BORRADOS, []);
    this.cargado = true;
  }

  private async guardar(): Promise<void> {
    await this.storage.set(CLAVE_REPORTES, this.reportes());
    await this.storage.set(CLAVE_BORRADOS, this.borrados);
  }

  private reemplazar(r: Reporte): void {
    this.reportes.update(l => l.map(x => (x.id === r.id ? r : x)));
  }

  /** Une lo que llegó del servidor con lo local: no pisa los cambios pendientes ni vuelve a traer lo que se borró. */
  private fusionar(remotos: Reporte[]): void {
    const actuales = this.reportes();
    const nuevos = remotos.filter(r => !actuales.some(a => a.remoteId === r.remoteId) && !this.borrados.includes(r.remoteId ?? -1));
    this.reportes.set([...actuales, ...nuevos].sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)));
  }

  private buscarDuplicado(n: ReporteNuevo): Reporte | undefined {
    return this.reportes().find(r => {
      if (r.origen !== 'local' || r.categoria !== n.categoria || normalizar(r.titulo) !== normalizar(n.titulo)) {
        return false;
      }
      return !r.ubicacion || !n.ubicacion || distanciaMetros(r.ubicacion, n.ubicacion) < METROS_DUPLICADO;
    });
  }

  private static nuevoId(): string {
    return globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}
