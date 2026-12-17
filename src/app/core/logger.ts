/** Niveles de registro, de menor a mayor gravedad. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  time: string;
  level: LogLevel;
  context: string;
  message: string;
}

const ORDER: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const MAX_ENTRIES = 200;

/**
 * Registro de eventos para depurar. Escribe en la consola con nivel y contexto, y guarda las últimas entradas en
 * memoria para poder inspeccionarlas desde DevTools (`window.__todoLog`) o adjuntarlas a un reporte de error.
 * Nunca debe recibir claves, tokens ni datos personales: se registra qué pasó, no con qué datos.
 */
export class Logger {
  readonly entries: LogEntry[] = [];

  constructor(public minLevel: LogLevel = 'debug') {}

  debug(context: string, message: string): void { this.write('debug', context, message); }
  info(context: string, message: string): void { this.write('info', context, message); }
  warn(context: string, message: string): void { this.write('warn', context, message); }
  error(context: string, message: string): void { this.write('error', context, message); }

  private write(level: LogLevel, context: string, message: string): void {
    if (ORDER[level] < ORDER[this.minLevel]) {
      return;
    }
    const entry: LogEntry = { time: new Date().toISOString(), level, context, message };
    this.entries.push(entry);
    if (this.entries.length > MAX_ENTRIES) {
      this.entries.shift();
    }
    const line = `[${entry.time}] ${level.toUpperCase()} ${context}: ${message}`;
    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.log(line);
  }
}

/** Instancia única de la app. En producción solo se registran avisos y errores. */
export const logger = new Logger();
