export const environment = {
  production: true,
  apiUrl: 'https://jsonplaceholder.typicode.com',
  // Calendario externo (Google Calendar API v3). Con demo: true las llamadas GET/POST las responde
  // un calendario de ejemplo dentro de la app; con demo: false van a Google y piden un token OAuth 2.0.
  calendar: {
    demo: true,
    apiUrl: 'https://www.googleapis.com/calendar/v3',
    calendarId: 'primary'
  }
};
