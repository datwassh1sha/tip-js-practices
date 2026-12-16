import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

function fakeServer({ slow = 0 } = {}) {
  const state = { closed: false, connections: 0 };
  return {
    state,
    close(callback) {
      state.closed = true;
      if (slow > 0) {
        setTimeout(callback, slow);
      } else {
        callback();
      }
    },
  };
}

function fakeLogger() {
  const events = [];
  return {
    events,
    info(event, fields) {
      events.push({ level: 'info', event, ...fields });
    },
    error(event, fields) {
      events.push({ level: 'error', event, ...fields });
    },
  };
}

test('shutdown прекращает приём запросов, закрывает pool и пишет итоговый лог', async () => {
  const server = fakeServer();
  let poolClosed = 0;
  const pool = {
    async end() {
      poolClosed += 1;
    },
  };
  const logger = fakeLogger();
  const shutdown = createShutdown({ server, pool, logger, timeoutMs: 1000 });

  await shutdown('SIGTERM');

  assert.equal(server.state.closed, true);
  assert.equal(poolClosed, 1);
  assert.deepEqual(
    logger.events.map((event) => event.event),
    ['shutdown_started', 'shutdown_completed'],
  );
  assert.equal(logger.events.at(-1).signal, 'SIGTERM');
});

test('повторный shutdown возвращает тот же promise и не закрывает ресурсы дважды', async () => {
  const server = fakeServer();
  let poolClosed = 0;
  const pool = {
    async end() {
      poolClosed += 1;
    },
  };
  const shutdown = createShutdown({ server, pool, logger: fakeLogger(), timeoutMs: 1000 });

  const first = shutdown('SIGTERM');
  const second = shutdown('SIGINT');
  assert.equal(first, second);
  await Promise.all([first, second]);

  assert.equal(poolClosed, 1);
});

test('shutdown завершается ошибкой после ограниченного таймаута', async () => {
  const server = fakeServer({ slow: 200 });
  let poolClosed = 0;
  const pool = {
    async end() {
      poolClosed += 1;
    },
  };
  const logger = fakeLogger();
  const shutdown = createShutdown({ server, pool, logger, timeoutMs: 20 });

  const started = Date.now();
  await assert.rejects(() => shutdown('SIGTERM'), /shutdown_timeout/);
  const elapsed = Date.now() - started;

  assert.ok(elapsed < 150, `shutdown ждал слишком долго: ${elapsed}ms`);
  assert.equal(poolClosed, 0);
  assert.ok(logger.events.some((event) => event.event === 'shutdown_failed'));
});
