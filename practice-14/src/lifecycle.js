// Корректное завершение: перестаём принимать запросы, ждём существующие,
// закрываем пул PostgreSQL и пишем итоговое событие. Вся операция ограничена
// timeoutMs. Функция не вызывает process.exit(): это делает точка входа.
export function createShutdown({ server, pool, logger, timeoutMs = 10000 } = {}) {
  let pending = null;

  const closeHttp = () =>
    new Promise((resolve, reject) => {
      if (!server) {
        resolve();
        return;
      }
      // server.close() перестаёт принимать новые подключения и вызывает
      // callback после завершения активных запросов.
      server.close((error) => (error ? reject(error) : resolve()));
    });

  const closePool = async () => {
    if (pool && typeof pool.end === 'function') {
      await pool.end();
    }
  };

  const run = async (signal) => {
    logger?.info('shutdown_started', { signal, timeoutMs });
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`shutdown_timeout: ${timeoutMs}ms`)), timeoutMs);
    });
    // Таймер не должен держать процесс живым.
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    try {
      await Promise.race([closeHttp(), timeout]);
      await Promise.race([closePool(), timeout]);
      logger?.info('shutdown_completed', { signal });
    } catch (error) {
      logger?.error('shutdown_failed', { signal, reason: error.message });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };

  return (signal = 'SIGTERM') => {
    if (!pending) {
      pending = run(signal);
    }
    return pending;
  };
}
