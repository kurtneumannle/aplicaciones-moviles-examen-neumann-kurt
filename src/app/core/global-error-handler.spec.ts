import { GlobalErrorHandler } from './global-error-handler';
import { logger } from './logger';

describe('GlobalErrorHandler', () => {
  it('registra un error no controlado en vez de perderlo', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const antes = logger.entries.length;
    new GlobalErrorHandler().handleError(new TypeError('algo salió mal'));
    const ultima = logger.entries[logger.entries.length - 1];
    expect(logger.entries.length).toBe(antes + 1);
    expect(ultima.level).toBe('error');
    expect(ultima.message).toContain('TypeError: algo salió mal');
  });

  it('acepta valores que no son Error', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => new GlobalErrorHandler().handleError('texto suelto')).not.toThrow();
  });
});
