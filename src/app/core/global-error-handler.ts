import { ErrorHandler, Injectable } from '@angular/core';
import { logger } from './logger';

/**
 * Captura cualquier error no controlado de la app, lo deja en el registro con su origen y evita que la pantalla
 * quede en blanco sin pistas. Reemplaza al manejador por defecto de Angular (que solo escribe en consola).
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    logger.error('app', `Error no controlado. ${text}`);
  }
}
