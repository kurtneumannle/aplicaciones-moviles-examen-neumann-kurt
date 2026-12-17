/** Punto geográfico donde se creó una tarea. */
export interface GeoPoint {
  lat: number;
  lng: number;
  /** Precisión del GPS en metros; null si el dispositivo no la informa. */
  accuracy: number | null;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  completed: boolean;
  /** Foto adjunta como data URL (cámara del dispositivo). */
  photo?: string;
  /** Ubicación donde se creó la tarea (GPS). */
  location?: GeoPoint;
  /** Id que devolvió el servicio web al sincronizar o importar. */
  remoteId?: number;
  /** true si el servicio web ya tiene la última versión de la tarea. */
  synced: boolean;
  origin: 'local' | 'remote' | 'calendar';
  /** Fecha y hora de la tarea (ISO 8601); se usa para el recordatorio y el evento de calendario. */
  dueAt?: string;
  /** Id del evento en el calendario externo (evita duplicar al importar o exportar). */
  calendarEventId?: string;
  createdAt: string;
}
