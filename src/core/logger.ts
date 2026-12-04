/** Leveled logger; debug output is suppressed in production builds unless enabled. */
export enum LogLevel { Debug = 0, Info = 1, Warn = 2, Error = 3 }
export class Logger {
  constructor(private level: LogLevel = LogLevel.Info, private tag = 'Forge') {}
  setLevel(l: LogLevel): void { this.level = l; }
  debug(...a: unknown[]): void { if (this.level <= LogLevel.Debug) console.debug(`[${this.tag}]`, ...a); }
  info(...a: unknown[]): void { if (this.level <= LogLevel.Info) console.info(`[${this.tag}]`, ...a); }
  warn(...a: unknown[]): void { if (this.level <= LogLevel.Warn) console.warn(`[${this.tag}]`, ...a); }
  error(...a: unknown[]): void { if (this.level <= LogLevel.Error) console.error(`[${this.tag}]`, ...a); }
}
export const logger = new Logger();
