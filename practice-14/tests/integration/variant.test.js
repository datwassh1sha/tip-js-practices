import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

// Вариант 7: readiness отвечает 503 с началом shutdown, до закрытия HTTP-сервера.
// Флаг «останавливаемся» приложение получает через isShuttingDown(); после
// начала shutdown сервер ещё принимает запросы, но readiness уже not_ready.

async function withApi(store, run) {
  let shuttingDown = false;
  const running = await startServer(
    createApp({
      store,
      releaseVersion: '1.0.0',
      isShuttingDown: () => shuttingDown,
    }),
  );
  try {
    await run(running, () => {
      shuttingDown = true;
    });
  } finally {
    await running.close();
  }
}

test('вариант 7: readiness возвращает 503 после начала shutdown до закрытия сервера', async () => {
  const store = createFakeStore();
  await withApi(store, async (running, beginShutdown) => {
    const before = await request(running.origin, '/health/ready');
    assert.equal(before.response.status, 200);
    assert.equal(before.body.status, 'ready');

    beginShutdown();

    const during = await request(running.origin, '/health/ready');
    assert.equal(during.response.status, 503);
    assert.equal(during.body.status, 'not_ready');
    assert.equal(during.body.version, '1.0.0');
  });
});

test('вариант 7: liveness при shutdown остаётся 200 и не обращается к базе', async () => {
  const store = createFakeStore();
  store.ping = async () => {
    throw new Error('database unavailable');
  };
  await withApi(store, async (running, beginShutdown) => {
    beginShutdown();
    const live = await request(running.origin, '/health/live');
    assert.equal(live.response.status, 200);
    assert.deepEqual(live.body, { status: 'ok' });
    const ready = await request(running.origin, '/health/ready');
    assert.equal(ready.response.status, 503);
    assert.equal(ready.body.status, 'not_ready');
  });
});

test('вариант 7: readiness не вызывает ping после начала shutdown', async () => {
  const store = createFakeStore();
  let pings = 0;
  store.ping = async () => {
    pings += 1;
    return true;
  };
  await withApi(store, async (running, beginShutdown) => {
    const ok = await request(running.origin, '/health/ready');
    assert.equal(ok.response.status, 200);
    assert.equal(pings, 1);

    beginShutdown();
    const during = await request(running.origin, '/health/ready');
    assert.equal(during.response.status, 503);
    assert.equal(pings, 1, 'readiness не должен ходить в базу после начала shutdown');
  });
});
