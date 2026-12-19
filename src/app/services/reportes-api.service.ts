import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, retry, timeout, timer } from 'rxjs';
import { environment } from '../../environments/environment';
import { CATEGORIAS, Prioridad, Reporte } from '../models/reporte.model';

/** Publicación tal como la entrega el servidor de ejemplo (JSONPlaceholder). */
export interface PostRemoto {
  id: number;
  userId: number;
  title: string;
  body: string;
}

const PRIORIDADES: Prioridad[] = ['baja', 'media', 'alta'];

/**
 * Cliente de la API REST de reportes (CRUD). Cada llamada tiene límite de tiempo y un reintento con espera,
 * y lo que llega se valida y se traduce al modelo de la app (Patrón Adapter) antes de usarse.
 * El servidor de ejemplo no guarda lo que se le envía; en producción basta cambiar `environment.apiUrl`
 * por un servidor propio con el mismo formato (README).
 */
@Injectable({ providedIn: 'root' })
export class ReportesApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/posts`;

  /** GET /posts?_page&_limit — una página de reportes de la comunidad. */
  listar(pagina = 1, limite = 10): Observable<Reporte[]> {
    return this.http.get<unknown[]>(this.base, { params: { _page: pagina, _limit: limite } }).pipe(
      timeout(8000),
      retry({ count: 1, delay: () => timer(500) }),
      map(filas => filas.filter(ReportesApiService.esPost).map(ReportesApiService.aReporte))
    );
  }

  /** POST /posts — devuelve el id que asigna el servidor. */
  crear(r: Reporte): Observable<{ id: number }> {
    return this.http.post<{ id: number }>(this.base, ReportesApiService.aPost(r)).pipe(timeout(8000), retry({ count: 1, delay: () => timer(500) }));
  }

  /** PATCH /posts/{id} */
  actualizar(remoteId: number, r: Reporte): Observable<unknown> {
    return this.http.patch(`${this.base}/${remoteId}`, ReportesApiService.aPost(r)).pipe(timeout(8000), retry({ count: 1, delay: () => timer(500) }));
  }

  /** DELETE /posts/{id} */
  eliminar(remoteId: number): Observable<unknown> {
    return this.http.delete(`${this.base}/${remoteId}`).pipe(timeout(8000), retry({ count: 1, delay: () => timer(500) }));
  }

  private static esPost(fila: unknown): fila is PostRemoto {
    const p = fila as PostRemoto;
    return !!p && typeof p.id === 'number' && typeof p.title === 'string' && typeof p.body === 'string' && typeof p.userId === 'number';
  }

  /** Adapter: del formato del servidor al de la app. Categoría y prioridad se derivan del id, porque el servidor de ejemplo no las tiene. */
  private static aReporte(p: PostRemoto): Reporte {
    const titulo = p.title.charAt(0).toUpperCase() + p.title.slice(1);
    return {
      id: `api-${p.id}`,
      remoteId: p.id,
      titulo: titulo.slice(0, 60),
      descripcion: p.body.replace(/\n/g, ' ').slice(0, 200),
      categoria: CATEGORIAS[p.id % CATEGORIAS.length].valor,
      prioridad: PRIORIDADES[p.userId % PRIORIDADES.length],
      sync: 'sincronizado',
      origen: 'api',
      creadoEn: new Date(2026, 0, 1 + p.id).toISOString(),
    };
  }

  /** Adapter inverso: del reporte de la app al cuerpo que recibe el servidor (sin la foto, que pesa). */
  private static aPost(r: Reporte): Record<string, unknown> {
    return {
      userId: 1,
      title: r.titulo,
      body: r.descripcion,
      categoria: r.categoria,
      prioridad: r.prioridad,
      lat: r.ubicacion?.lat,
      lng: r.ubicacion?.lng,
    };
  }
}
