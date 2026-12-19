import { HttpEvent, HttpHandlerFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { logger } from './logger';

/**
 * Interceptor HTTP (patrón Chain of Responsibility de Angular): identifica la app ante nuestro servidor
 * y deja en el registro cada llamada con su duración, para detectar llamadas lentas sin abrir DevTools.
 * La cabecera solo se agrega al servidor propio: las APIs de terceros (mapas, clima) no la necesitan.
 */
export function apiInterceptor(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
  const propia = req.url.startsWith(environment.apiUrl);
  const conCabecera = propia ? req.clone({ setHeaders: { 'X-App': 'GeoReporte' } }) : req;
  const inicio = performance.now();
  return next(conCabecera).pipe(
    tap({
      next: ev => {
        if (ev instanceof HttpResponse) {
          logger.info('http', `${req.method} ${req.urlWithParams} -> ${ev.status} en ${Math.round(performance.now() - inicio)} ms`);
        }
      },
      error: err => logger.warn('http', `${req.method} ${req.urlWithParams} falló: ${err?.status ?? 'sin respuesta'}`),
    })
  );
}
