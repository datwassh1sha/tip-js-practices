import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createShutdown } from './lifecycle.js';
import { createLogger } from './logger.js';
import { createPostgresStore } from './store.js';

let pool;
let server;
let logger;

function fail(event, fields) {
  if (logger) {
    logger.error(event, fields);
  } else {
    console.error(JSON.stringify({ level: 'error', event, ...fields }));
  }
  process.exitCode = 1;
}

try {
  const config = readConfig();
  logger = createLogger({ level: config.logLevel });
  pool = createPool(config.connectionString);
  const store = createPostgresStore(pool);
  await store.ping();

  // Вариант 7: флаг «останавливаемся» поднимается до закрытия HTTP-сервера,
  // поэтому readiness сразу отвечает 503, пока существующие запросы доходят.
  let shuttingDown = false;
  const app = createApp({
    store,
    enableDebugReset: config.enableDebugReset,
    releaseVersion: config.releaseVersion,
    logger,
    isShuttingDown: () => shuttingDown,
  });
  server = app.listen(config.port, config.host, () => {
    logger.info('server_started', {
      host: config.host,
      port: config.port,
      version: config.releaseVersion,
      environment: config.environment,
    });
  });
  server.on('error', (error) => {
    fail('server_error', {
      code: error.code === 'EADDRINUSE' ? 'PORT_IN_USE' : 'LISTEN_FAILED',
      message: error.message,
    });
  });

  const shutdown = createShutdown({ server, pool, logger });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      shuttingDown = true;
      shutdown(signal)
        .then(() => {
          process.exitCode = 0;
        })
        .catch((error) => {
          fail('shutdown_error', { signal, message: error.message });
        });
    });
  }
} catch (error) {
  fail('server_start_failed', { message: error.message });
  if (pool) {
    await pool.end().catch(() => {});
  }
  process.exitCode = 1;
}
