import { randomUUID } from 'node:crypto';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const SENSITIVE = new Set(['password', 'authorization', 'cookie', 'connectionstring']);

// Скрывает чувствительные ключи на всех уровнях вложенности.
function redact(value, depth = 0) {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (depth > 6) {
    return '[TRUNCATED]';
  }
  if (Array.isArray(value)) {
    return value.map((item) => redact(item, depth + 1));
  }
  const result = {};
  for (const [key, item] of Object.entries(value)) {
    result[key] = SENSITIVE.has(key.toLowerCase()) ? '[REDACTED]' : redact(item, depth + 1);
  }
  return result;
}

// JSON-логгер: одна запись — один JSON-объект в одной строке.
export function createLogger({
  level = 'info',
  output = console.log,
  clock = () => new Date().toISOString(),
} = {}) {
  if (!Object.hasOwn(LEVELS, level)) {
    throw new TypeError(`Неизвестный уровень логов: ${level}.`);
  }
  const threshold = LEVELS[level];
  const write = (entryLevel, event, fields = {}) => {
    if (LEVELS[entryLevel] < threshold) {
      return;
    }
    const entry = redact({
      timestamp: clock(),
      level: entryLevel,
      event,
      ...fields,
    });
    output(JSON.stringify(entry));
  };
  return {
    debug: (event, fields) => write('debug', event, fields),
    info: (event, fields) => write('info', event, fields),
    warn: (event, fields) => write('warn', event, fields),
    error: (event, fields) => write('error', event, fields),
  };
}

// Добавляет X-Request-Id и пишет завершение запроса по событию ответа.
// В path попадает только путь без query string.
export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
} = {}) {
  if (!logger) {
    throw new TypeError('requestLogger требует logger.');
  }
  return (req, res, next) => {
    const requestId = createRequestId();
    const startedAt = clock();
    req.requestId = requestId;
    res.set('X-Request-Id', requestId);
    let logged = false;
    const finish = () => {
      if (logged) {
        return;
      }
      logged = true;
      const path = (req.originalUrl ?? req.url ?? '/').split('?')[0];
      logger.info('http_request', {
        requestId,
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: Math.max(0, Math.round((clock() - startedAt) * 100) / 100),
      });
    };
    res.once('finish', finish);
    res.once('close', finish);
    next();
  };
}
