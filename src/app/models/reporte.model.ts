/** Punto geográfico donde se hizo un reporte. */
export interface GeoPoint {
  lat: number;
  lng: number;
  /** Precisión del GPS en metros; null si el dispositivo no la informa. */
  accuracy: number | null;
}

export type Categoria = 'bache' | 'luminaria' | 'basura' | 'seguridad' | 'otro';
export type Prioridad = 'baja' | 'media' | 'alta';

export interface Clima {
  temperaturaC: number;
  descripcion: string;
}

/** Un reporte de incidencia urbana. `sync` indica si el servidor ya tiene su última versión. */
export interface Reporte {
  /** Id local (uuid); sirve aunque no haya internet. */
  id: string;
  /** Id que devolvió el servidor al sincronizar. */
  remoteId?: number;
  titulo: string;
  descripcion: string;
  categoria: Categoria;
  prioridad: Prioridad;
  ubicacion?: GeoPoint;
  /** Dirección aproximada (geocodificación inversa de OpenStreetMap). */
  direccion?: string;
  clima?: Clima;
  /** Foto como data URL (cámara, ya reducida a 800 px). */
  foto?: string;
  sync: 'sincronizado' | 'pendiente';
  origen: 'local' | 'api';
  creadoEn: string;
}

/** Lo que llena la persona en el formulario. */
export type ReporteNuevo = Pick<Reporte, 'titulo' | 'descripcion' | 'categoria' | 'prioridad' | 'ubicacion' | 'direccion' | 'clima' | 'foto'>;

export const CATEGORIAS: { valor: Categoria; etiqueta: string; icono: string }[] = [
  { valor: 'bache', etiqueta: 'Bache', icono: 'construct-outline' },
  { valor: 'luminaria', etiqueta: 'Luminaria', icono: 'bulb-outline' },
  { valor: 'basura', etiqueta: 'Basura', icono: 'trash-outline' },
  { valor: 'seguridad', etiqueta: 'Seguridad', icono: 'shield-outline' },
  { valor: 'otro', etiqueta: 'Otro', icono: 'ellipsis-horizontal-outline' },
];

export const PRIORIDADES: { valor: Prioridad; etiqueta: string; color: string }[] = [
  { valor: 'baja', etiqueta: 'Baja', color: 'success' },
  { valor: 'media', etiqueta: 'Media', color: 'warning' },
  { valor: 'alta', etiqueta: 'Alta', color: 'danger' },
];

export function etiquetaCategoria(c: Categoria): string {
  return CATEGORIAS.find(x => x.valor === c)?.etiqueta ?? c;
}
export function iconoCategoria(c: Categoria): string {
  return CATEGORIAS.find(x => x.valor === c)?.icono ?? 'alert-outline';
}
export function colorPrioridad(p: Prioridad): string {
  return PRIORIDADES.find(x => x.valor === p)?.color ?? 'medium';
}
