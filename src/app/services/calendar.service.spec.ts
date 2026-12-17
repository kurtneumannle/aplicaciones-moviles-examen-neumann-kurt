import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { demoCalendarInterceptor } from '../core/demo-calendar.interceptor';
import { MemoryStorage } from '../testing/fakes';
import { AuthService } from './auth.service';
import { CalendarService } from './calendar.service';
import { StorageService } from './storage.service';
import { TaskService } from './task.service';

describe('CalendarService (contrato con Google Calendar API)', () => {
  it('convierte eventos y descarta los cancelados o sin fecha', () => {
    expect(CalendarService.fromGoogle({ id: 'a', summary: 'Reunión', start: { dateTime: '2027-01-05T10:00:00Z' } })).toHaveLength(1);
    expect(CalendarService.fromGoogle({ id: 'b', start: { date: '2027-01-05' } })[0].title).toBe('Evento sin título');
    expect(CalendarService.fromGoogle({ id: 'c', status: 'cancelled', start: { date: '2027-01-05' } })).toEqual([]);
    expect(CalendarService.fromGoogle({ id: 'd' })).toEqual([]);
  });

  it('con un token envía GET y POST con la cabecera Authorization', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(CalendarService);
    const http = TestBed.inject(HttpTestingController);
    service.accessToken.set('token-de-prueba');

    const list = firstValueFrom(service.listEvents(new Date('2027-01-01T00:00:00Z')));
    const get = http.expectOne(r => r.method === 'GET' && r.url.endsWith('/calendars/primary/events'));
    expect(get.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
    expect(get.request.params.get('singleEvents')).toBe('true');
    get.flush({ items: [{ id: 'x', summary: 'Uno', start: { dateTime: '2027-01-02T10:00:00Z' } }] });
    expect((await list)[0].title).toBe('Uno');

    const created = firstValueFrom(service.createEvent('Dos', 'detalle', '2027-01-03T12:00:00.000Z'));
    const post = http.expectOne(r => r.method === 'POST');
    expect(post.request.body.end.dateTime).toBe('2027-01-03T13:00:00.000Z');
    post.flush({ ...post.request.body, id: 'y' });
    expect((await created).id).toBe('y');
    http.verify();
  });
});

describe('Importar y exportar con el calendario de ejemplo', () => {
  async function setup() {
    localStorage.removeItem('demo-calendar');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([demoCalendarInterceptor])),
        { provide: StorageService, useValue: new MemoryStorage() },
      ],
    });
    await TestBed.inject(AuthService).register('kurt', 'clave-segura');
    const tasks = TestBed.inject(TaskService);
    await tasks.load();
    return tasks;
  }

  it('importa los eventos una sola vez', async () => {
    const tasks = await setup();
    expect(await tasks.importFromCalendar()).toBe(3);
    expect(await tasks.importFromCalendar()).toBe(0);
    expect(tasks.tasks().every(t => t.origin === 'calendar' && !!t.dueAt)).toBe(true);
  });

  it('exporta una tarea con fecha y no la duplica', async () => {
    const tasks = await setup();
    const task = await tasks.add('Entregar informe', 'IPSS', undefined, undefined, '2027-03-01T15:00:00.000Z');
    expect(await tasks.exportToCalendar(task.id)).toBe(true);
    expect(await tasks.exportToCalendar(task.id)).toBe(false);
    expect(tasks.tasks()[0].calendarEventId).toMatch(/^demo-/);
    expect(await tasks.importFromCalendar()).toBe(3); // los 3 de ejemplo, no el recién exportado
  });

  it('una tarea sin fecha no se exporta', async () => {
    const tasks = await setup();
    const task = await tasks.add('Sin fecha', '');
    expect(await tasks.exportToCalendar(task.id)).toBe(false);
  });
});
