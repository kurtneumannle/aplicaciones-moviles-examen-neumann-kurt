import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

/** Evento de calendario tal como lo usa la app. */
export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  /** Inicio en ISO 8601. */
  start: string;
}

/** Forma (reducida) de un evento de Google Calendar API v3. */
export interface GoogleEvent {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

/**
 * Integración con Google Calendar API v3: GET para leer los próximos eventos y POST para crear uno.
 * El token OAuth 2.0 se mantiene solo en memoria: nunca se guarda en el dispositivo ni en el repositorio.
 */
@Injectable({ providedIn: 'root' })
export class CalendarService {
  private http = inject(HttpClient);
  private readonly config = environment.calendar;

  readonly demo = this.config.demo;
  readonly accessToken = signal('');

  listEvents(from = new Date()): Observable<CalendarEvent[]> {
    return this.http
      .get<{ items?: GoogleEvent[] }>(this.url(), {
        headers: this.headers(),
        params: { timeMin: from.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '50' },
      })
      .pipe(map(res => (res.items ?? []).flatMap(item => CalendarService.fromGoogle(item))));
  }

  createEvent(title: string, description: string, startIso: string): Observable<CalendarEvent> {
    const start = new Date(startIso);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const body: GoogleEvent = {
      summary: title,
      description,
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() },
    };
    return this.http
      .post<GoogleEvent>(this.url(), body, { headers: this.headers() })
      .pipe(map(item => CalendarService.fromGoogle(item)[0]));
  }

  /** Descarta eventos cancelados o sin fecha, que no sirven como tarea. */
  static fromGoogle(item: GoogleEvent): CalendarEvent[] {
    const start = item.start?.dateTime ?? (item.start?.date ? `${item.start.date}T09:00:00` : undefined);
    if (!item.id || !start || item.status === 'cancelled') {
      return [];
    }
    return [{ id: item.id, title: (item.summary || 'Evento sin título').slice(0, 60), description: (item.description ?? '').slice(0, 140), start }];
  }

  private url(): string {
    return `${this.config.apiUrl}/calendars/${encodeURIComponent(this.config.calendarId)}/events`;
  }

  private headers(): HttpHeaders {
    const token = this.accessToken().trim();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
