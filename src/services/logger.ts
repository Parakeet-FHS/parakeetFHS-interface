type LogContext = Record<string, unknown>

export const logger = {
  info(message: string, context?: LogContext) {
    const prefixe = '[INFO]';
    console.info(`${prefixe}${message}`, context)
  },

  debug(message: string, context?: LogContext) {
    const prefixe = '[DEBUG]';
    console.debug(`${prefixe}${message}`, context)
  },

  warn(message: string, context?: LogContext) {
    const prefixe = '[WARN]';
    console.warn(`${prefixe}${message}`, context)
  },

  error(error: unknown, context?: LogContext) {
    const normalized =
      error instanceof Error
        ? { name: error.name, message: error.message, stack: error.stack }
        : { message: String(error) }

    console.error(normalized, context)
    return
  },
}