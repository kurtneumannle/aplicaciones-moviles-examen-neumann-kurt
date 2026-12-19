export const environment = {
  production: false,
  /**
   * API REST de reportes (CRUD). Servidor de ejemplo JSONPlaceholder: responde como un servicio real pero no
   * guarda lo que se le envía. Para un servidor propio (MockAPI, Supabase, Firebase) cambiar esta URL por la
   * del recurso, con el mismo formato (README, sección «Cambiar de servidor»).
   */
  apiUrl: 'https://jsonplaceholder.typicode.com',
  /** Geocodificación inversa (dirección a partir del GPS): Nominatim de OpenStreetMap, sin clave. */
  geocodingUrl: 'https://nominatim.openstreetmap.org',
  /** Clima actual: Open-Meteo, sin clave. */
  climaUrl: 'https://api.open-meteo.com/v1',
};
