import assert from 'node:assert/strict';
import test from 'node:test';
import { createLogger, requestLogger } from '../../src/logger.js';

test('logger пишет одну JSON-запись с обязательными полями', () => {
  const lines = [];
  const logger = createLogger({
    level: 'info',
    output: (line) => lines.push(line),
    clock: () => '2026-12-15T18:00:00.000Z',
  });
  logger.info('server_started', { port: 5505 });

  assert.equal(lines.length, 1);
  assert.equal(lines[0].includes('\n'), false);
  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp: '2026-12-15T18:00:00.000Z',
    level: 'info',
    event: 'server_started',
    port: 5505,
  });
});

test('logger отбрасывает события ниже настроенного уровня', () => {
  const lines = [];
  const logger = createLogger({
    level: 'warn',
    output: (line) => lines.push(line),
    clock: () => '2026-12-15T18:00:00.000Z',
  });
  logger.debug('ignored_debug');
  logger.info('ignored_info');
  logger.warn('kept_warn');
  logger.error('kept_error');

  assert.deepEqual(
    lines.map((line) => JSON.parse(line).event),
    ['kept_warn', 'kept_error'],
  );
});

test('logger скрывает password, authorization, cookie и connectionString', () => {
  const lines = [];
  const logger = createLogger({
    level: 'debug',
    output: (line) => lines.push(line),
    clock: () => '2026-12-15T18:00:00.000Z',
  });
  logger.error('auth_failed', {
    password: 'secret-password',
    Authorization: 'Bearer token',
    head: {
      Cookie: 'sid=abc',
      connectionString: 'postgresql://tip_app:secret@db:5432/tip_tasks',
    },
  });

  const entry = JSON.parse(lines[0]);
  assert.equal(entry.password, '[REDACTED]');
  assert.equal(entry.Authorization, '[REDACTED]');
  assert.equal(entry.head.Cookie, '[REDACTED]');
  assert.equal(entry.head.connectionString, '[REDACTED]');
  const text = lines[0];
  assert.equal(text.includes('secret-password'), false);
  assert.equal(text.includes('Bearer token'), false);
  assert.equal(text.includes('sid=abc'), false);
  assert.equal(text.includes('postgresql://'), false);
});

test('requestLogger возвращает X-Request-Id и фиксирует метод, путь, статус и durationMs', () => {
  const lines = [];
  const logger = createLogger({
    level: 'info',
    output: (line) => lines.push(line),
    clock: () => '2026-12-15T18:00:00.000Z',
  });
  let now = 0;
  const times = [1000, 1004.25];
  const middleware = requestLogger({
    logger,
    createRequestId: () => 'req-test-1',
    clock: () => times[now++] ?? 0,
  });

  const handlers = [];
  const headers = {};
  const req = { method: 'GET', originalUrl: '/api/tasks?q=secret&completed=true' };
  const res = {
    statusCode: 200,
    set(name, value) {
      headers[name] = value;
    },
    once(event, handler) {
      handlers.push({ event, handler });
    },
  };
  let nextCalled = false;
  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(headers['X-Request-Id'], 'req-test-1');
  assert.equal(lines.length, 0);

  for (const { event, handler } of handlers) {
    if (event === 'finish') {
      handler();
    }
  }

  assert.equal(lines.length, 1);
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.event, 'http_request');
  assert.equal(entry.requestId, 'req-test-1');
  assert.equal(entry.method, 'GET');
  assert.equal(entry.path, '/api/tasks');
  assert.equal(entry.status, 200);
  assert.equal(entry.durationMs, 4.25);
  assert.equal(lines[0].includes('secret'), false);
  assert.equal(lines[0].includes('completed=true'), false);
});
