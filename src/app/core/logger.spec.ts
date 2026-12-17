import { Logger } from './logger';

describe('Logger', () => {
  it('guarda las entradas con nivel y contexto y respeta el nivel mínimo', () => {
    const log = new Logger('warn');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    log.debug('a', 'no debe guardarse');
    log.info('a', 'tampoco');
    log.warn('auth', 'aviso');
    log.error('storage', 'fallo');
    expect(log.entries.map(e => e.level)).toEqual(['warn', 'error']);
    expect(log.entries[1].context).toBe('storage');
  });

  it('conserva solo las últimas 200 entradas', () => {
    const log = new Logger('debug');
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    for (let i = 0; i < 250; i++) log.info('x', `n${i}`);
    expect(log.entries).toHaveLength(200);
    expect(log.entries[0].message).toBe('n50');
  });
});
