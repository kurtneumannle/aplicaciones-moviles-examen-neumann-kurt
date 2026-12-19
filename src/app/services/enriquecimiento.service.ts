import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, retry, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { Clima, GeoPoint } from '../models/reporte.model';

/** Descripción en español de los códigos meteorológicos WMO que entrega Open-Meteo. */
export function descripcionClima(codigo: number): string {
  if (codigo === 0) return 'Despejado';
  if (codigo <= 3) return 'Parcialmente nublado';
  if (codigo <= 48) return 'Niebla';
  if (codigo <= 57) return 'Llovizna';
  if (codigo <= 67) return 'Lluvia';
  if (codigo <= 77) return 'Nieve';
  if (codigo <= 82) return 'Chubascos';
  return 'Tormenta';
}

/**
 * Enriquece un reporte con datos de la ubicación GPS: dirección aproximada (Nominatim, OpenStreetMap) y clima
 * actual (Open-Meteo). Ambas APIs son públicas y sin clave. Si fallan, el reporte se guarda igual sin esos datos.
 */
@Injectable({ providedIn: 'root' })
export class EnriquecimientoService {
  private http = inject(HttpClient);

  /** Dirección legible (calle, barrio y comuna) o null si no se pudo obtener. */
  direccion(p: GeoPoint): Observable<string | null> {
    return this.http
      .get<{ display_name?: string; address?: Record<string, string> }>(`${environment.geocodingUrl}/reverse`, {
        params: { format: 'jsonv2', lat: p.lat, lon: p.lng, zoom: 18, 'accept-language': 'es' },
      })
      .pipe(
        timeout(6000),
        retry(1),
        map(r => {
          const a = r.address ?? {};
          const calle = [a['road'], a['house_number']].filter(Boolean).join(' ');
          const zona = a['suburb'] ?? a['neighbourhood'] ?? a['city_district'] ?? a['city'] ?? a['town'];
          const texto = [calle, zona].filter(Boolean).join(', ');
          return texto || r.display_name?.split(',').slice(0, 3).join(',').trim() || null;
        }),
        catchError(() => of(null))
      );
  }

  /** Temperatura y estado del tiempo en el punto, o null si no se pudo obtener. */
  clima(p: GeoPoint): Observable<Clima | null> {
    return this.http
      .get<{ current?: { temperature_2m?: number; weather_code?: number } }>(`${environment.climaUrl}/forecast`, {
        params: { latitude: p.lat, longitude: p.lng, current: 'temperature_2m,weather_code' },
      })
      .pipe(
        timeout(6000),
        retry(1),
        map(r => {
          const t = r.current?.temperature_2m;
          const c = r.current?.weather_code;
          return typeof t === 'number' && typeof c === 'number' ? { temperaturaC: Math.round(t), descripcion: descripcionClima(c) } : null;
        }),
        catchError(() => of(null))
      );
  }
}
