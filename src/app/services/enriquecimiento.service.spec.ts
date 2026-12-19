import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { EnriquecimientoService, descripcionClima } from './enriquecimiento.service';

const punto = { lat: -33.4489, lng: -70.6693, accuracy: 10 };

function preparar() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { svc: TestBed.inject(EnriquecimientoService), http: TestBed.inject(HttpTestingController) };
}

describe('EnriquecimientoService (APIs con GPS)', () => {
  it('arma la dirección con calle y barrio', async () => {
    const { svc, http } = preparar();
    const p = firstValueFrom(svc.direccion(punto));
    const req = http.expectOne(r => r.url.endsWith('/reverse'));
    expect(req.request.params.get('lat')).toBe('-33.4489');
    req.flush({ address: { road: 'Alameda', house_number: '123', suburb: 'Santiago' } });
    expect(await p).toBe('Alameda 123, Santiago');
  });

  it('devuelve null si el servicio de direcciones falla (el reporte se guarda igual)', async () => {
    const { svc, http } = preparar();
    const p = firstValueFrom(svc.direccion(punto));
    // un reintento: hay que fallar las dos veces
    http.expectOne(r => r.url.endsWith('/reverse')).flush('error', { status: 500, statusText: 'Error' });
    http.expectOne(r => r.url.endsWith('/reverse')).flush('error', { status: 500, statusText: 'Error' });
    expect(await p).toBeNull();
  });

  it('lee la temperatura y describe el tiempo', async () => {
    const { svc, http } = preparar();
    const p = firstValueFrom(svc.clima(punto));
    http.expectOne(r => r.url.endsWith('/forecast')).flush({ current: { temperature_2m: 24.6, weather_code: 0 } });
    expect(await p).toEqual({ temperaturaC: 25, descripcion: 'Despejado' });
  });

  it('descarta una respuesta de clima con formato inesperado', async () => {
    const { svc, http } = preparar();
    const p = firstValueFrom(svc.clima(punto));
    http.expectOne(r => r.url.endsWith('/forecast')).flush({ current: { temperature_2m: 'calor' } });
    expect(await p).toBeNull();
  });

  it('traduce los códigos del tiempo', () => {
    expect(descripcionClima(2)).toBe('Parcialmente nublado');
    expect(descripcionClima(63)).toBe('Lluvia');
    expect(descripcionClima(95)).toBe('Tormenta');
  });
});
