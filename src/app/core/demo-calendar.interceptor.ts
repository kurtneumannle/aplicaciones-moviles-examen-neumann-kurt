import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { GoogleEvent } from '../services/calendar.service';

const KEY = 'demo-calendar';

/** Eventos de ejemplo (ficticios), con fechas relativas a hoy. */
function seed(): GoogleEvent[] {
  const at = (days: number, hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return { dateTime: d.toISOString() };
  };
  return [
    { id: 'demo-1', summary: 'Examen transversal (ejemplo)', description: 'Entrega de la aplicación', start: at(2, 21) },
    { id: 'demo-2', summary: 'Reunión de proyecto (ejemplo)', description: 'Revisar avances', start: at(4, 19) },
    { id: 'demo-3', summary: 'Control médico (ejemplo)', description: '', start: at(7, 10) },
  ];
}

function read(): GoogleEvent[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as GoogleEvent[]) : seed();
  } catch {
    return seed();
  }
}

/**
 * Calendario de EJEMPLO: responde los GET y POST dirigidos a la API de Google Calendar mientras
 * `environment.calendar.demo` sea true, para probar la integración sin cuenta ni credenciales.
 */
export const demoCalendarInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.calendar.demo || !req.url.startsWith(environment.calendar.apiUrl)) {
    return next(req);
  }
  const events = read();
  if (req.method === 'POST') {
    const created = { ...(req.body as GoogleEvent), id: `demo-${Date.now()}` };
    localStorage.setItem(KEY, JSON.stringify([...events, created]));
    return of(new HttpResponse({ status: 200, body: created })).pipe(delay(150));
  }
  return of(new HttpResponse({ status: 200, body: { items: events } })).pipe(delay(150));
};
