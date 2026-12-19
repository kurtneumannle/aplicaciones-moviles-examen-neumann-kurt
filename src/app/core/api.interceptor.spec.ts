import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { apiInterceptor } from './api.interceptor';

describe('apiInterceptor', () => {
  function preparar() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()] });
    return { http: TestBed.inject(HttpClient), ctrl: TestBed.inject(HttpTestingController) };
  }

  it('identifica la app solo ante el servidor propio', () => {
    const { http, ctrl } = preparar();
    http.get(`${environment.apiUrl}/posts`).subscribe();
    expect(ctrl.expectOne(`${environment.apiUrl}/posts`).request.headers.get('X-App')).toBe('GeoReporte');
    http.get('https://api.open-meteo.com/v1/forecast').subscribe();
    expect(ctrl.expectOne('https://api.open-meteo.com/v1/forecast').request.headers.has('X-App')).toBe(false);
  });
});
