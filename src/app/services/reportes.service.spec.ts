import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { Reporte, ReporteNuevo } from '../models/reporte.model';
import { FakeRed, MemoryStorage } from '../testing/fakes';
import { RedService } from './red.service';
import { ReportesApiService } from './reportes-api.service';
import { DuplicadoError, ReportesService, distanciaMetros, normalizar } from './reportes.service';
import { StorageService } from './storage.service';

class FakeApi {
  creados: Reporte[] = [];
  borrados: number[] = [];
  actualizados: number[] = [];
  falla = false;
  remotos: Reporte[] = [];
  private siguiente = 101;

  listar(): Observable<Reporte[]> {
    return this.falla ? throwError(() => new Error('sin servidor')) : of(this.remotos);
  }
  crear(r: Reporte): Observable<{ id: number }> {
    if (this.falla) return throwError(() => new Error('sin servidor'));
    this.creados.push(r);
    return of({ id: this.siguiente++ });
  }
  actualizar(id: number): Observable<unknown> {
    this.actualizados.push(id);
    return of({});
  }
  eliminar(id: number): Observable<unknown> {
    this.borrados.push(id);
    return of({});
  }
}

const base: ReporteNuevo = { titulo: 'Bache en la calle', descripcion: 'Hay un bache profundo', categoria: 'bache', prioridad: 'alta' };

function preparar() {
  const red = new FakeRed();
  const api = new FakeApi();
  TestBed.configureTestingModule({
    providers: [
      { provide: StorageService, useClass: MemoryStorage },
      { provide: RedService, useValue: red },
      { provide: ReportesApiService, useValue: api },
    ],
  });
  return { svc: TestBed.inject(ReportesService), red, api, storage: TestBed.inject(StorageService) as MemoryStorage };
}

describe('ReportesService (offline-first y cola de envío)', () => {
  it('sin conexión guarda el reporte como pendiente y no llama al servidor', async () => {
    const { svc, red, api, storage } = preparar();
    red.online.set(false);
    const r = await svc.crear(base);
    expect(r.sync).toBe('pendiente');
    expect(api.creados).toHaveLength(0);
    expect(svc.pendientes()).toBe(1);
    expect(storage.data.get('reportes')).toContain('Bache en la calle'); // quedó guardado en el teléfono
  });

  it('al volver internet envía solo lo pendiente y lo marca como sincronizado', async () => {
    const { svc, red, api } = preparar();
    red.online.set(false);
    await svc.crear(base);
    await svc.crear({ ...base, titulo: 'Luminaria apagada', categoria: 'luminaria' });
    red.poner(true);
    await vi.waitFor(() => expect(svc.pendientes()).toBe(0));
    expect(api.creados).toHaveLength(2);
    expect(svc.reportes().every(r => r.sync === 'sincronizado' && r.remoteId !== undefined)).toBe(true);
  });

  it('con conexión envía de inmediato', async () => {
    const { svc, api } = preparar();
    const r = await svc.crear(base);
    expect(api.creados).toHaveLength(1);
    expect(r.sync).toBe('sincronizado');
    expect(r.remoteId).toBe(101);
  });

  it('si el servidor falla, el reporte queda pendiente y no se pierde', async () => {
    const { svc, api } = preparar();
    api.falla = true;
    const r = await svc.crear(base);
    expect(r.sync).toBe('pendiente');
    expect(svc.reportes()).toHaveLength(1);
  });

  it('rechaza un reporte duplicado (mismo título y categoría en el mismo lugar)', async () => {
    const { svc } = preparar();
    const aqui = { lat: -33.4489, lng: -70.6693, accuracy: 10 };
    await svc.crear({ ...base, ubicacion: aqui });
    await expect(svc.crear({ ...base, titulo: ' BACHE en la calle ', ubicacion: { ...aqui, lat: -33.44891 } })).rejects.toBeInstanceOf(DuplicadoError);
    expect(svc.reportes()).toHaveLength(1);
  });

  it('acepta el mismo título si el lugar está lejos', async () => {
    const { svc } = preparar();
    await svc.crear({ ...base, ubicacion: { lat: -33.4489, lng: -70.6693, accuracy: 10 } });
    await svc.crear({ ...base, ubicacion: { lat: -33.4589, lng: -70.6693, accuracy: 10 } }); // ~1,1 km
    expect(svc.reportes()).toHaveLength(2);
  });

  it('eliminar sin conexión encola el borrado y lo envía al volver internet', async () => {
    const { svc, red, api } = preparar();
    const r = await svc.crear(base); // con red: queda con remoteId 101
    red.online.set(false);
    await svc.eliminar(r.id);
    expect(svc.reportes()).toHaveLength(0);
    expect(api.borrados).toHaveLength(0);
    red.poner(true);
    await vi.waitFor(() => expect(api.borrados).toEqual([101]));
  });

  it('editar marca el reporte pendiente y lo reenvía con PATCH', async () => {
    const { svc, api } = preparar();
    const r = await svc.crear(base);
    await svc.actualizar(r.id, { titulo: 'Bache muy grande' });
    expect(api.actualizados).toEqual([101]);
    expect(svc.obtener(r.id)?.titulo).toBe('Bache muy grande');
    expect(svc.obtener(r.id)?.sync).toBe('sincronizado');
  });

  it('sin conexión y sin datos guardados informa el error en vez de quedarse cargando', async () => {
    const { svc, red } = preparar();
    red.online.set(false);
    await svc.cargar();
    expect(svc.error()).toContain('Sin conexión');
    expect(svc.cargando()).toBe(false);
  });

  it('con conexión trae reportes del servidor y no repite los que ya tiene', async () => {
    const { svc, api } = preparar();
    const remoto: Reporte = { id: 'api-1', remoteId: 1, titulo: 'Remoto', descripcion: 'Del servidor', categoria: 'otro', prioridad: 'baja', sync: 'sincronizado', origen: 'api', creadoEn: '2026-01-02T00:00:00.000Z' };
    api.remotos = [remoto];
    await svc.cargar(true);
    await svc.cargar(true);
    expect(svc.reportes().filter(r => r.remoteId === 1)).toHaveLength(1);
  });

  it('un reporte borrado no vuelve a aparecer al refrescar desde el servidor', async () => {
    const { svc, api, red } = preparar();
    const remoto: Reporte = { id: 'api-1', remoteId: 1, titulo: 'Remoto', descripcion: 'Del servidor', categoria: 'otro', prioridad: 'baja', sync: 'sincronizado', origen: 'api', creadoEn: '2026-01-02T00:00:00.000Z' };
    api.remotos = [remoto];
    await svc.cargar(true);
    red.online.set(false);
    await svc.eliminar('api-1');
    await svc.cargar(true); // sin red no descarga, pero tampoco lo vuelve a mostrar
    expect(svc.reportes()).toHaveLength(0);
  });

  it('filtra por texto sin distinguir tildes ni mayúsculas, y por categoría', () => {
    const lista = [
      { ...base, id: '1', titulo: 'Luminaria rota', descripcion: 'Calle Matías Cousiño', categoria: 'luminaria' },
      { ...base, id: '2', titulo: 'Bache', descripcion: 'Avenida', categoria: 'bache' },
    ] as Reporte[];
    expect(ReportesService.filtrar(lista, 'MATIAS cousino', null).map(r => r.id)).toEqual(['1']);
    expect(ReportesService.filtrar(lista, '', 'bache').map(r => r.id)).toEqual(['2']);
    expect(ReportesService.filtrar(lista, 'zzz', null)).toEqual([]);
  });

  it('normaliza texto y calcula distancias', () => {
    expect(normalizar('  Árbol Caído ')).toBe('arbol caido');
    expect(distanciaMetros({ lat: 0, lng: 0 }, { lat: 0, lng: 0 })).toBe(0);
    expect(Math.round(distanciaMetros({ lat: -33.4489, lng: -70.6693 }, { lat: -33.4589, lng: -70.6693 }))).toBeGreaterThan(1000);
  });
});
